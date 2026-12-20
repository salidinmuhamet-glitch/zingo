"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createZnsKit } = require("..");
const { createPetitionStore } = require("../petitions");
const { createRegistry, TREASURY } = require("../registry");
const { createDirectory } = require("../profiles");
const { status: healthy } = require("./registry-fixture");

const address = "utest1" + "q".repeat(85);
const other = "utest1" + "p".repeat(85);
function setup(options = {}) {
  const local = { data: null };
  const petitions = createPetitionStore({
    load: async () => structuredClone(local.data),
    save: async (db) => {
      local.data = structuredClone(db);
    },
  });
  const kit = createZnsKit({
    lookup: async (name) => (name === "free" ? null : { name, address: name === "alice" ? address : other }),
    owns: async (ua) => ua === address,
    validate: async (ua) => [address, other].includes(ua),
    directory: async () => null,
    petitions,
    ...options,
  });
  return { kit, local, petitions };
}

test("seven independent operations, both suffixes and the bare label", async () => {
  const { kit } = setup();
  assert.deepEqual(Object.keys(kit), [
    "resolveName",
    "getProfile",
    "isNameAvailable",
    "registerName",
    "createPetition",
    "signPetition",
    "getSignatures",
  ]);
  for (const name of ["Alice", " ALICE.zec ", "alice.ZCASH"]) assert.equal(await kit.resolveName(name), address);
  assert.equal(await kit.isNameAvailable("alice"), false);
  assert.equal(await kit.isNameAvailable("free.zec"), true);
});

test("invalid inputs fail before querying either service", async () => {
  let calls = 0;
  const { kit } = setup({
    lookup: async () => {
      calls++;
    },
  });
  for (const value of [
    "",
    "a.b",
    "alice.zcash.zec",
    "ab c",
    "a:1",
    "аlice",
    "abc\u200e",
    "K",
    "x".repeat(63),
    "u1abc",
    null,
    {},
  ]) {
    await assert.rejects(kit.getProfile(value), { code: "invalid-name" });
  }
  assert.equal(calls, 0);
});

test("wrong chain, bad native validation, missing fields or name mismatch never mean available", async () => {
  for (const record of [
    { name: "alice", address: "u1main" },
    { name: "bob", address },
    { name: "alice", address: address + "q" },
    {},
    undefined,
  ]) {
    const { kit } = setup({ lookup: async () => record });
    await assert.rejects(kit.isNameAvailable("alice"), { code: "invalid-address" });
  }
  const { kit } = setup({
    lookup: async () => {
      throw new Error("offline");
    },
  });
  await assert.rejects(kit.isNameAvailable("free"), /offline/);
});

test("profile binds the exact username and UA, parses only safe link text", async () => {
  const { kit } = setup({
    directory: async () => ({
      username: "Alice",
      address,
      address_verified: true,
      links: [
        { url: "https://example.org/alice?private=1", is_verified: true },
        { url: "https://example.com/a", is_verified: "true" },
        { url: "javascript:alert(1)" },
        { url: "https://allowed.example@evil.example/a" },
        { url: "http://example.org" },
        null,
      ],
    }),
  });
  assert.deepEqual(await kit.getProfile("Alice.zcash"), {
    name: "alice",
    address,
    verified: true,
    socials: [
      { url: "https://example.org/alice", verified: true },
      { url: "https://example.com/a", verified: false },
    ],
  });
});

test("directory cannot replace the destination or verify a different binding", async () => {
  for (const response of [
    null,
    { username: "alice-123", address },
    { username: "alice", address: other },
    { username: "alice", address: "u1main" },
  ]) {
    const { kit } = setup({
      directory: async () =>
        response && { ...response, address_verified: true, links: [{ url: "https://example.org" }] },
    });
    assert.deepEqual(await kit.getProfile("alice"), { name: "alice", address, verified: false, socials: [] });
  }
});

test("profile endpoint is fixed, without redirects, credentials or an address query", async () => {
  const directory = createDirectory(async (url, options) => {
    assert.equal(url, "https://zcash.me/api/lookup/alice");
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    return { status: 404 };
  });
  assert.equal(await directory("alice"), null);
  await assert.rejects(createDirectory(async () => ({ status: 503 }))("alice"), { code: "directory-unavailable" });
});

test("a scoped directory key enables both social lists without exposing the key to the renderer", async () => {
  const directory = createDirectory(async (url, options) => {
    assert.equal(url, "https://zcash.me/api/resolve/alice");
    assert.equal(options.headers["X-API-Key"], "test-only");
    assert.equal(options.redirect, "error");
    return {
      ok: true,
      json: async () => ({
        username: "alice",
        address,
        address_verified: true,
        authenticated_links: [{ url: "https://example.org/verified", is_verified: true }],
        unauthenticated_links: [{ url: "https://example.org/user", is_verified: true }, { url: "javascript:x" }],
      }),
    };
  }, "test-only");
  const result = await setup({ directory }).kit.getProfile("alice.zec");
  assert.deepEqual(result.socials, [
    { url: "https://example.org/verified", verified: true },
    { url: "https://example.org/user", verified: false },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /test-only/);
});

test("registerName builds one testnet claim without broadcasting, rechecks availability and ownership", async () => {
  const { kit } = setup();
  assert.deepEqual(await kit.registerName("Free.zec", address), {
    name: "free",
    address: TREASURY,
    memo: "ZNS:claim:1y:free:" + address,
  });
  await assert.rejects(kit.registerName("alice", address), { code: "taken" });
  await assert.rejects(kit.registerName("free", other), { code: "not-owner" });
  await assert.rejects(kit.registerName("free", "u1main"), { code: "invalid-address" });
});

test("only the owner can create and sign, both operations verify the current registration", async () => {
  const { kit, petitions } = setup();
  await assert.rejects(kit.createPetition("bob", "No"), { code: "not-owner" });
  await assert.rejects(kit.createPetition("free", "No"), { code: "not-found" });
  for (const text of [" ", "x".repeat(513)])
    await assert.rejects(kit.createPetition("alice", text), { code: "invalid-text" });
  const item = await kit.createPetition("alice", " Vote ");
  assert.equal(item.text, "Vote");
  await assert.rejects(kit.signPetition(item.id, "bob"), { code: "not-owner" });
  assert.deepEqual(await kit.getSignatures(item.id), []);
  await kit.signPetition(item.id, "alice.zec");
  const [signature] = await kit.getSignatures(item.id);
  assert.equal(signature.valid, true);
  assert.equal(signature.name, "alice");
  assert.equal((await petitions.list())[0].count, 1);
  await assert.rejects(kit.getSignatures("no-such-id"), { code: "unknown-petition" });
});

test("simultaneous aliases produce one signature; edits invalidate the local receipt", async () => {
  const { kit, local } = setup();
  const { id } = await kit.createPetition("alice", "Petition");
  const results = await Promise.allSettled([kit.signPetition(id, "Alice.zcash"), kit.signPetition(id, "alice.zec")]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.find((r) => r.status === "rejected").reason.code, "already-signed");
  assert.equal((await kit.getSignatures(id)).length, 1);
  local.data.items[0].text = "Changed text";
  assert.equal((await kit.getSignatures(id))[0].valid, false);
});

const rpcResponse = (result) => ({ ok: true, json: async () => ({ result, id: 1, jsonrpc: "2.0" }) });
test("batch uses a single anonymous snapshot, a later review gets a fresh one", async () => {
  const requests = [];
  const registry = createRegistry(async (url, options) => {
    const rpc = JSON.parse(options.body);
    assert.equal(url, "https://light.zcash.me/zns-testnet");
    assert.ok(!options.body.includes("alice"));
    assert.ok(!options.body.includes(address));
    requests.push(rpc.method);
    return rpcResponse(rpc.method === "status" ? healthy : [{ name: "alice", address }]);
  });
  const [found, missing] = await Promise.all([registry("alice"), registry("free")]);
  assert.equal(found.address, address);
  assert.equal(missing, null);
  await registry("alice");
  assert.deepEqual(requests, ["status", "resolve", "status", "resolve"]);
});

test("the retry uses a new page when the testnet indexer catches up", async () => {
  let attempt = 0;
  const lookup = createRegistry(async (_url, options) => {
    const { method } = JSON.parse(options.body);
    if (method === "status") return rpcResponse({ ...healthy, synced: ++attempt === 2 });
    return rpcResponse(attempt === 1 ? [] : [{ name: "alice", address }]);
  });
  assert.equal(await setup({ lookup }).kit.isNameAvailable("alice"), false);
  assert.equal(attempt, 2);
});

test("unsynced or unexpected registry and incomplete pages cannot declare a name free", async () => {
  for (const [status, list] of [
    [{ ...healthy, synced: false }, []],
    [{ ...healthy, treasury_address: other }, []],
    [{ ...healthy, viewing_key: "unexpected-key" }, []],
    [{ ...healthy, viewing_key: null }, []],
    [healthy, {}],
    [healthy, [null]],
  ]) {
    const lookup = createRegistry(async (_url, options) =>
      rpcResponse(JSON.parse(options.body).method === "status" ? status : list),
    );
    await assert.rejects(setup({ lookup }).kit.isNameAvailable("alice"));
  }
});
