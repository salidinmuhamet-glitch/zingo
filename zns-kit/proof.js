"use strict";

// App signatures are independent of Zcash wallet keys. The board only
// certifies that a client received a challenge at a particular ZNS binding.
const crypto = require("node:crypto");
const { canonicalName, fail, testAddress } = require("./validation");

const PROTOCOL = "Zingo/ZNS/testnet/petitions/1";
const BINDING_MS = 24 * 60 * 60 * 1000;
const CHALLENGE_MS = 30 * 60 * 1000;
const uuid = (s) => typeof s === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(s);
const txid = (s) => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
function keys() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  return {
    secret: privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url"),
    publicKey: publicKey.export({ format: "der", type: "spki" }).toString("base64url"),
  };
}
function parseKey(value) {
  if (typeof value !== "string" || !/^[\w-]{59}$/.test(value)) fail("invalid-proof");
  const key = crypto.createPublicKey({ key: Buffer.from(value, "base64url"), format: "der", type: "spki" });
  if (
    key.asymmetricKeyType !== "ed25519" ||
    key.export({ type: "spki", format: "der" }).toString("base64url") !== value
  )
    fail("invalid-proof");
  return key;
}
const bytes = (fields) => Buffer.from(JSON.stringify([PROTOCOL, ...fields]));
function sign(secret, fields) {
  const key = crypto.createPrivateKey({ key: Buffer.from(secret, "base64url"), format: "der", type: "pkcs8" });
  return crypto.sign(null, bytes(fields), key).toString("base64url");
}
function verify(publicKey, fields, signature) {
  try {
    if (typeof signature !== "string" || !/^[\w-]{86}$/.test(signature)) return false;
    const sig = Buffer.from(signature, "base64url");
    return sig.toString("base64url") === signature && crypto.verify(null, bytes(fields), parseKey(publicKey), sig);
  } catch {
    return false;
  }
}

function bindingOf(name, record) {
  if (!record) fail("not-found");
  if (record.name !== name || !testAddress(record.address) || !txid(record.txid)) fail("invalid-address");
  return { name, address: record.address, registration: record.txid };
}
function sameBinding(a, b) {
  return a.name === b.name && a.address === b.address && a.registration === b.registration;
}
const responseFields = (issuer, id, token) => ["redeem", issuer, id, token];
const certificateFields = (issuer, c) => [
  "certificate",
  issuer,
  c.id,
  c.name,
  c.address,
  c.registration,
  c.publicKey,
  c.issuedAt,
  c.expiresAt,
];
function certify(issuer, challenge, now) {
  const { id, name, address, registration, publicKey } = challenge;
  const cert = { id, name, address, registration, publicKey, issuedAt: now, expiresAt: now + BINDING_MS };
  return { ...cert, signature: sign(issuer.secret, certificateFields(issuer.publicKey, cert)) };
}
function validCertificate(issuer, c) {
  try {
    return (
      uuid(c.id) &&
      c.name === canonicalName(c.name) &&
      testAddress(c.address) &&
      txid(c.registration) &&
      Number.isSafeInteger(c.issuedAt) &&
      c.issuedAt > 0 &&
      c.expiresAt === c.issuedAt + BINDING_MS &&
      !!parseKey(c.publicKey) &&
      verify(issuer, certificateFields(issuer, c), c.signature)
    );
  } catch {
    return false;
  }
}

// A signature covers the exact petition, including the creator's certificate,
// signature and text. A board cannot move a signature to a different petition.
const actionFields = (issuer, p) => [
  "action",
  issuer,
  p.kind,
  p.id,
  p.text,
  p.parent,
  p.signedAt,
  p.certificate.signature,
];
function createPacket(issuer, device, petition, now = Date.now()) {
  const action = {
    kind: petition ? "sign" : "create",
    id: petition?.id || crypto.randomUUID(),
    text: petition?.text ?? device.text,
    parent: petition?.signature ?? null,
    signedAt: now,
    certificate: device.certificate,
  };
  if (device.publicKey !== device.certificate?.publicKey) fail("invalid-proof");
  return { ...action, signature: sign(device.secret, actionFields(issuer, action)) };
}
function validPacket(issuer, p, petition = null) {
  try {
    const cert = p.certificate;
    if (
      !validCertificate(issuer, cert) ||
      !Number.isSafeInteger(p.signedAt) ||
      p.signedAt < cert.issuedAt ||
      p.signedAt >= cert.expiresAt ||
      !uuid(p.id) ||
      typeof p.text !== "string" ||
      !p.text.trim() ||
      p.text.length > 512 ||
      p.text.trim() !== p.text
    )
      return false;
    if (petition) {
      if (
        p.kind !== "sign" ||
        p.id !== petition.id ||
        p.text !== petition.text ||
        p.parent !== petition.signature ||
        !validPacket(issuer, petition)
      )
        return false;
    } else if (p.kind !== "create" || p.parent !== null) return false;
    return verify(cert.publicKey, actionFields(issuer, p), p.signature);
  } catch {
    return false;
  }
}

function inspect(issuer, record) {
  if (!record || typeof record !== "object") fail("invalid-proof");
  const { petition, signatures } = record;
  if (!validPacket(issuer, petition) || !Array.isArray(signatures)) fail("invalid-proof");
  const names = new Set();
  const entries = signatures.map((p) => {
    if (!p || typeof p.certificate?.name !== "string") fail("invalid-proof");
    const { name, address, registration, publicKey } = p.certificate;
    const valid = !names.has(name) && validPacket(issuer, p, petition);
    if (valid) names.add(name);
    return { name, address, registration, publicKey, signedAt: p.signedAt, signature: p.signature, valid };
  });
  const summary = {
    id: petition.id,
    text: petition.text,
    name: petition.certificate.name,
    createdAt: petition.signedAt,
    count: names.size,
  };
  return { summary, entries };
}
module.exports = {
  keys,
  parseKey,
  sign,
  verify,
  uuid,
  bindingOf,
  sameBinding,
  responseFields,
  certify,
  validCertificate,
  createPacket,
  validPacket,
  inspect,
  CHALLENGE_MS,
};
