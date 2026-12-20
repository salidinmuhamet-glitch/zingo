"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const snapshot = require("../../examples/testnet-petition.json");
const { verifySnapshot } = require("../../scripts/verify-zns-board");
const { keys } = require("../proof");
const boardKey = "MCowBQYDK2VwAyEAU9-5utKq3rmY1GNwN_YUiFJCmcByQ348rh1x67yYeMk";

test("two public receipts verify offline without the board or wallet", async () => {
  const rows = await verifySnapshot(snapshot, boardKey);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].author, "zingopine73518");
  assert.deepEqual(rows[0].signers, ["zingopine73518", "zingosky73518"]);
  assert.doesNotMatch(JSON.stringify(snapshot), /secret|token|ZNS-PETITION:1:|PRIVATE KEY/i);
  await assert.rejects(verifySnapshot(snapshot, keys().publicKey), /issuer/);
  await assert.rejects(verifySnapshot({ issuer: boardKey, records: [] }, boardKey), /empty/);
});

test("edited petition, certificate, duplicate signature, or replayed record fails verification", async () => {
  for (const tamper of [
    (s) => (s.records[0].petition.text = "Different proposal"),
    (s) => (s.records[0].signatures[1].certificate.name = "changed"),
    (s) => s.records[0].signatures.push(s.records[0].signatures[0]),
    (s) => s.records.push(s.records[0]),
    (s) => (s.records[0].signatures[1] = null),
  ]) {
    const copy = structuredClone(snapshot);
    tamper(copy);
    await assert.rejects(verifySnapshot(copy, boardKey), /invalid-proof|Duplicate or invalid/);
  }
});

test("a registration change is distinct from a bad historical signature", async () => {
  const changed = async (name) => ({
    name,
    address: snapshot.records[0].petition.certificate.address,
    txid: "a".repeat(64),
  });
  await assert.rejects(verifySnapshot(snapshot, boardKey, changed), /binding changed/);
});

test("the demo CLI additionally detects an omitted receipt and refuses a substituted issuer", () => {
  const run = (filename, key) =>
    spawnSync(process.execPath, [path.resolve(__dirname, "../../scripts/verify-zns-board.js"), filename, "--key", key, "--demo"], {
      encoding: "utf8",
      windowsHide: true,
    });
  const source = path.resolve(__dirname, "../../examples/testnet-petition.json");
  const ok = run(source, boardKey);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /2 signatures/);
  assert.equal(run(source, keys().publicKey).status, 1);
  const copy = structuredClone(snapshot);
  copy.records[0].signatures.pop();
  const filename = path.join(os.tmpdir(), "zns-omitted-" + require("node:crypto").randomUUID() + ".json");
  fs.writeFileSync(filename, JSON.stringify(copy), { flag: "wx" });
  try {
    const bad = run(filename, boardKey);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /two published testnet receipts/);
  } finally {
    fs.unlinkSync(filename);
  }
});
