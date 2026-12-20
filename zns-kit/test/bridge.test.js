"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("node:os");
const fs = require("node:fs/promises");
const path = require("node:path");
const { installZns } = require("../../public/znsBridge");
const { TREASURY } = require("../registry");
const { status } = require("./registry-fixture");

const address = "utest1" + "q".repeat(85);

async function harness(t, { readOnly = false, chain = "test", encryption = true } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "zns-test-"));
  t.after(async () => {
    await fs.rm(path.join(dir, "zns-testnet.bin"), { force: true });
    await fs.rmdir(dir);
  });
  const handlers = new Map();
  const native = {
    parse_address: () =>
      JSON.stringify({
        status: "success",
        chain_name: chain,
        address_kind: "unified",
        receivers_available: ["orchard"],
      }),
    wallet_kind: () => JSON.stringify({ kind: readOnly ? "view only" : "Loaded from seed or mnemonic phrase" }),
    check_my_address: (ua) => JSON.stringify({ is_wallet_address: ua === address }),
  };
  let directoryReads = 0;
  const resolve = installZns({
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    app: { getPath: () => dir },
    requireNative: () => native,
    safeStorage: {
      isAsyncEncryptionAvailable: async () => encryption,
      getSelectedStorageBackend: () => "gnome_libsecret",
      // Opaque storage stub to exercise the async API and atomic rename.
      encryptStringAsync: async (data) => Buffer.from(data).reverse(),
      decryptStringAsync: async (bytes) => ({ result: bytes.reverse().toString() }),
    },
    fetchFn: async (url, options) => {
      if (url === "https://zcash.me/api/lookup/alice") {
        directoryReads++;
        return { ok: true, json: async () => ({ username: "alice", address, address_verified: true }) };
      }
      const { method } = JSON.parse(options.body);
      const result = method === "status" ? status : [{ name: "alice", address }];
      return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, result }) };
    },
  });
  return {
    resolve,
    directoryReads: () => directoryReads,
    call: (operation, ...args) => handlers.get("zns:" + operation)(null, ...args),
  };
}

test("a payment lookup stays private and an explicit profile lookup uses the same UA", async (t) => {
  const bridge = await harness(t);
  assert.deepEqual(await bridge.resolve("alice"), { ok: true, address });
  assert.equal(bridge.directoryReads(), 0);
  const profile = await bridge.call("profile", "Alice.zec");
  assert.deepEqual(profile.value, { name: "alice", address, socials: [], verified: true });
  assert.equal(bridge.directoryReads(), 1);
  assert.deepEqual(await bridge.call("available", "free"), { ok: true, value: true });
  assert.equal((await bridge.call("register", "free", address)).value.memo, "ZNS:claim:1y:free:" + address);
});

test("native validation and wallet ownership are enforced behind IPC", async (t) => {
  const otherChain = await harness(t, { chain: "main" });
  assert.equal((await otherChain.resolve("alice")).ok, false);
  assert.deepEqual(await otherChain.call("profile", "alice"), { ok: false, reason: "invalid-address" });
  assert.equal(otherChain.directoryReads(), 0);
  const watch = await harness(t, { readOnly: true });
  assert.deepEqual(await watch.call("register", "free", address), { ok: false, reason: "not-owner" });
  assert.deepEqual(await watch.call("create", "alice", "one"), { ok: false, reason: "not-owner" });
  assert.deepEqual(await watch.call("list"), { ok: true, value: [] });
});

test("the desktop store refuses plaintext fallback", async (t) => {
  const bridge = await harness(t, { encryption: false });
  assert.deepEqual(await bridge.call("create", "alice", "one"), { ok: false, reason: "storage" });
  assert.deepEqual(await bridge.call("list"), { ok: true, value: [] });
});

test("a petition round-trips through the file and only public receipt data leaves IPC", async (t) => {
  const bridge = await harness(t);
  const { value: item } = await bridge.call("create", "alice", "Local test");
  assert.equal((await bridge.call("sign", item.id, "alice.zcash")).ok, true);
  const list = await bridge.call("list");
  const receipts = await bridge.call("signatures", item.id);
  assert.equal(list.value[0].count, 1);
  assert.equal(receipts.value[0].valid, true);
  assert.doesNotMatch(JSON.stringify([list, receipts]), /PRIVATE KEY/);
  assert.deepEqual(await bridge.call("sign", item.id, "alice"), { ok: false, reason: "already-signed" });
});

test("resolve and profile attach local lookalike warnings from the snapshot without extra RPC calls", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "zns-lookalike-"));
  t.after(async () => {
    await fs.rm(path.join(dir, "zns-testnet.bin"), { force: true });
    await fs.rmdir(dir);
  });
  const handlers = new Map();
  const spoofAddr = "utest1" + "p".repeat(85);
  let resolveCalls = 0;
  const resolve = installZns({
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    app: { getPath: () => dir },
    requireNative: () => ({
      parse_address: () =>
        JSON.stringify({
          status: "success",
          chain_name: "test",
          address_kind: "unified",
          receivers_available: ["orchard"],
        }),
      wallet_kind: () => JSON.stringify({ kind: "Loaded from seed or mnemonic phrase" }),
      check_my_address: () => JSON.stringify({ is_wallet_address: false }),
    }),
    safeStorage: {
      isAsyncEncryptionAvailable: async () => true,
      getSelectedStorageBackend: () => "gnome_libsecret",
      encryptStringAsync: async (data) => Buffer.from(data),
      decryptStringAsync: async (bytes) => ({ result: bytes.toString() }),
    },
    fetchFn: async (url, options) => {
      if (url.startsWith("https://zcash.me/")) return { ok: false, status: 404, json: async () => ({}) };
      const { method } = JSON.parse(options.body);
      if (method === "resolve") resolveCalls++;
      const result =
        method === "status"
          ? status
          : [
              { name: "almatymeetup", address },
              { name: "a1matymeetup", address: spoofAddr },
            ];
      return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, result }) };
    },
  });

  const resolved = await resolve("a1matymeetup");
  assert.deepEqual(resolved, {
    ok: true,
    address: spoofAddr,
    lookalikes: [{ name: "almatymeetup", reason: "confusable" }],
  });
  assert.equal(resolveCalls, 1);

  const profile = await handlers.get("zns:profile")(null, "a1matymeetup.zcash");
  assert.equal(profile.ok, true);
  assert.deepEqual(profile.lookalikes, [{ name: "almatymeetup", reason: "confusable" }]);
  assert.equal(resolveCalls, 2);
});
