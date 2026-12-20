"use strict";

const proof = require("./proof");
const { canonicalName, fail, ZnsError } = require("./validation");

// No secret is sent to the renderer. The app has an independent local device
// key for each name, registry transaction and board. The board gets the public
// key and its signatures, never a wallet key or other memos.
function createBoardClient({ url, key, storage, fetchFn, lookup, owns, messages, clock = Date.now }) {
  let base;
  try {
    base = new URL(url);
    proof.parseKey(key);
    if (
      base.username ||
      base.password ||
      base.pathname !== "/" ||
      base.search ||
      base.hash ||
      (base.protocol !== "https:" && !(base.protocol === "http:" && base.hostname === "127.0.0.1"))
    )
      fail("board-config");
  } catch {
    fail("board-config");
  }
  const seen = new Map();
  let pending = Promise.resolve();
  function serial(fn) {
    const action = pending.then(fn);
    pending = action.catch(() => {});
    return action;
  }
  async function rpc(path, body) {
    try {
      const response = await fetchFn(base.origin + "/v1/" + path, {
        method: body ? "POST" : "GET",
        ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}),
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true)
        fail(
          typeof result.reason === "string" && /^[a-z-]{1,32}$/.test(result.reason)
            ? result.reason
            : "board-unavailable",
        );
      if (result.issuer !== key) fail("invalid-proof");
      return result.value;
    } catch (err) {
      if (err instanceof ZnsError) throw err;
      fail("board-unavailable");
    }
  }
  async function deviceFor(input) {
    const name = canonicalName(input);
    const binding = proof.bindingOf(name, await lookup(name));
    if (!(await owns(binding.address))) fail("not-owner");
    const id = [key, name, binding.registration].join(":");
    const stored = (await storage.load()) ?? {};
    const device = stored[id] || proof.keys();
    const save = async () => storage.save({ ...stored, [id]: device });
    const cert = device.certificate;
    const ready =
      proof.validCertificate(key, cert) &&
      proof.sameBinding(cert, binding) &&
      device.publicKey === cert.publicKey &&
      cert.expiresAt > clock();
    return { name, binding, device, ready, save };
  }
  async function verifyDevice(input, request = false) {
    const { name, device, binding, ready, save } = await deviceFor(input);
    if (ready) return { name, state: "verified", expiresAt: device.certificate.expiresAt };
    let challenge = device.challenge;
    if (!challenge || challenge.expiresAt <= clock()) {
      if (!request) return { name, state: "unverified" };
      challenge = await rpc("challenge", { name, publicKey: device.publicKey });
      if (!proof.uuid(challenge.id) || !Number.isSafeInteger(challenge.expiresAt)) fail("invalid-proof");
      device.challenge = { id: challenge.id, expiresAt: challenge.expiresAt };
      await save();
    }
    const marker = "ZNS-PETITION:1:" + challenge.id + ":";
    const transfers = await messages();
    const lines = transfers
      .filter((t) => t.kind === "received" && t.status === "confirmed" && Array.isArray(t.memos))
      .flatMap((t) => t.memos)
      .filter((m) => typeof m === "string" && m.startsWith(marker));
    const tokens = lines.map((m) => m.slice(marker.length).split(/\s/, 1)[0]).filter((s) => /^[\w-]{32}$/.test(s));
    if (!tokens.length) return { name, state: "pending", expiresAt: challenge.expiresAt };
    // Only redeem a challenge generated on this device. An unsolicited memo
    // cannot trigger a request for another name, key, wallet or origin.
    const token = tokens[0];
    const signature = proof.sign(device.secret, proof.responseFields(key, challenge.id, token));
    let cert;
    try {
      cert = await rpc("confirm", { id: challenge.id, token, signature });
    } catch (error) {
      // A lost reply can leave a spent challenge on the device. Drop only
      // a definitely expired one and let the user explicitly request another.
      if (error.code === "expired-proof") {
        delete device.challenge;
        await save();
      }
      throw error;
    }
    if (
      !proof.validCertificate(key, cert) ||
      cert.id !== challenge.id ||
      cert.publicKey !== device.publicKey ||
      !proof.sameBinding(cert, binding) ||
      cert.expiresAt <= clock()
    )
      fail("invalid-proof");
    device.certificate = cert;
    delete device.challenge;
    await save();
    return { name, state: "verified", expiresAt: cert.expiresAt };
  }
  async function load(id) {
    if (!proof.uuid(id)) fail("unknown-petition");
    const record = await rpc("petitions/" + id);
    if (record?.petition?.id !== id) fail("invalid-proof");
    const result = proof.inspect(key, record);
    if (seen.has(id) && seen.get(id) !== record.petition.signature) fail("invalid-proof");
    seen.set(id, record.petition.signature);
    return { ...result, petition: record.petition };
  }
  async function write(name, address, petition, text) {
    const { device, ready, binding } = await deviceFor(name);
    if (binding.address !== address) fail("changed");
    if (!ready) fail("proof-required");
    const packet = proof.createPacket(key, { ...device, text }, petition, clock());
    const saved = await rpc("action", packet);
    const result = proof.inspect(key, saved);
    if (saved.petition.id !== packet.id) fail("invalid-proof");
    if (!petition) {
      if (saved.petition.signature !== packet.signature) fail("invalid-proof");
      seen.set(packet.id, packet.signature);
      return result.summary;
    }
    const receipt = result.entries.find((p) => p.valid && p.signature === packet.signature);
    if (!receipt) fail("invalid-proof");
    return receipt;
  }
  return {
    origin: base.origin,
    verifyDevice: (name, request) => serial(() => verifyDevice(name, request)),
    async list() {
      const records = await rpc("petitions");
      if (!Array.isArray(records)) fail("invalid-proof");
      return records.map((record) => {
        const { summary } = proof.inspect(key, record);
        if (seen.has(summary.id) && seen.get(summary.id) !== record.petition.signature) fail("invalid-proof");
        seen.set(summary.id, record.petition.signature);
        return summary;
      });
    },
    create: (name, address, text) => serial(() => write(name, address, null, text)),
    sign: (id, name, address) => serial(async () => write(name, address, (await load(id)).petition)),
    signatures: async (id) => (await load(id)).entries,
  };
}

module.exports = { createBoardClient };
