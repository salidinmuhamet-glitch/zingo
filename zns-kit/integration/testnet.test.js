"use strict";

// Opt-in and read-only. No wallet is loaded. Network requests consist only of
// anonymous ZNS snapshots and one public test name sent to the directory.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { randomBytes } = require("node:crypto");
const native = require("../../src/native.node");
const { createZnsKit } = require("..");
const { createRegistry } = require("../registry");
const { createDirectory } = require("../profiles");
const { createBoardClient } = require("../board-client");
const { verifySnapshot } = require("../../scripts/verify-zns-board");
const { boardServer } = require("../../server/http");
const snapshot = require("../../examples/testnet-petition.json");
const key = "MCowBQYDK2VwAyEAU9-5utKq3rmY1GNwN_YUiFJCmcByQ348rh1x67yYeMk";
const [record] = snapshot.records;
const { name, address } = record.petition.certificate;

async function validate(ua) {
  const parsed = JSON.parse(await native.parse_address(ua));
  return (
    parsed.status === "success" &&
    parsed.chain_name === "test" &&
    parsed.address_kind === "unified" &&
    parsed.receivers_available.includes("orchard")
  );
}

test("testnet · seven kit operations · read-only registry and two signed receipts", { timeout: 120000 }, async (t) => {
  const lookup = createRegistry(fetch);
  const directory = createDirectory(fetch);
  const owns = async () => false;
  // Serve the historical, signed public example locally. This replica has
  // neither the operator's signing key nor a challenge delivery endpoint.
  const server = boardServer({
    key,
    entry(id) {
      assert.equal(id, record.petition.id);
      return record;
    },
    list: () => snapshot.records,
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const petitions = createBoardClient({
    url: "http://127.0.0.1:" + server.address().port,
    key,
    fetchFn: fetch,
    lookup,
    owns,
  });
  const kit = createZnsKit({ lookup, validate, owns, directory, petitions });
  const fresh = "znscheck" + randomBytes(8).toString("hex");

  await t.test(
    "resolveName and isNameAvailable agree with testnet for both claims and a random unused label",
    async () => {
      const [rows, recipient, taken, available] = await Promise.all([
        verifySnapshot(snapshot, key, lookup),
        kit.resolveName(name + ".zcash"),
        kit.isNameAvailable(name),
        kit.isNameAvailable(fresh),
      ]);
      assert.deepEqual(rows[0].signers, ["zingopine73518", "zingosky73518"]);
      assert.equal(recipient, address);
      assert.equal(taken, false);
      assert.equal(available, true);
    },
  );

  await t.test("getProfile uses the public directory and retains the native-validated testnet address", async () => {
    const profile = await kit.getProfile(name);
    assert.equal(profile.address, address);
    assert.equal(profile.name, name);
    assert.equal(typeof profile.verified, "boolean");
    assert.ok(Array.isArray(profile.socials));
  });

  await t.test(
    "registerName refuses an occupied label and constructs a review-only claim for an unused one",
    async () => {
      // Only this dry run supplies a simulated owner. No send function exists here.
      const dry = createZnsKit({ lookup, validate, owns: async (ua) => ua === address, directory, petitions });
      const [draft] = await Promise.all([
        dry.registerName(fresh, address),
        assert.rejects(kit.registerName(name, address), { code: "taken" }),
        assert.rejects(kit.registerName(fresh, address), { code: "not-owner" }),
      ]);
      assert.equal(draft.memo, "ZNS:claim:1y:" + fresh + ":" + address);
      assert.equal(await validate(draft.address), true);
    },
  );

  await t.test("createPetition and signPetition refuse to write with only a public registry entry", async () => {
    await Promise.all([
      assert.rejects(kit.createPetition(name, "Read-only check"), { code: "not-owner" }),
      assert.rejects(kit.signPetition(record.petition.id, name), { code: "not-owner" }),
    ]);
  });

  await t.test("getSignatures verifies the real two-name snapshot over a loopback API", async () => {
    const [summary] = await petitions.list();
    const entries = await kit.getSignatures(summary.id);
    assert.equal(summary.count, 2);
    assert.equal(entries.length, 2);
    assert.ok(entries.every((entry) => entry.valid));
    assert.notEqual(entries[0].publicKey, entries[1].publicKey);
    assert.notEqual(entries[0].address, entries[1].address);
  });
});
