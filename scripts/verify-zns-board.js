"use strict";
// Verify a public snapshot without opening a wallet or a private database.
// Always supply an issuer key learned independently from the board operator.
const fs = require("node:fs");
const { inspect, bindingOf, sameBinding, parseKey } = require("../zns-kit/proof");
const { createRegistry } = require("../zns-kit/registry");

async function verifySnapshot(snapshot, key, lookup) {
  parseKey(key);
  if (snapshot?.issuer !== key || !Array.isArray(snapshot.records) || !snapshot.records.length)
    throw Error("Unexpected issuer, file format or empty snapshot");
  const ids = new Set();
  const results = [];
  for (const record of snapshot.records) {
    const { summary, entries } = inspect(key, record);
    if (ids.has(summary.id) || entries.some((entry) => !entry.valid))
      throw Error("Duplicate or invalid record in snapshot");
    ids.add(summary.id);
    const certificates = [record.petition, ...record.signatures].map((p) => p.certificate);
    if (lookup)
      await Promise.all(
        certificates.map(async (cert) => {
          const binding = bindingOf(cert.name, await lookup(cert.name));
          if (!sameBinding(cert, binding)) throw Error("A testnet binding changed since the signature");
        }),
      );
    results.push({ id: summary.id, author: summary.name, signers: entries.map((entry) => entry.name) });
  }
  return results;
}

async function main() {
  const filename = process.argv[2];
  const keyAt = process.argv.indexOf("--key");
  const key = keyAt === -1 ? process.env.ZNS_BOARD_KEY : process.argv[keyAt + 1];
  if (!filename || !key)
    throw Error("Usage: node scripts/verify-zns-board.js SNAPSHOT.json --key BOARD_PUBLIC_KEY [--testnet]");
  const snapshot = JSON.parse(fs.readFileSync(filename, "utf8").replace(/^\uFEFF/, ""));
  const live = process.argv.includes("--testnet");
  const rows = await verifySnapshot(snapshot, key, live ? createRegistry(fetch) : null);
  if (process.argv.includes("--demo")) {
    const [demo] = rows;
    if (
      rows.length !== 1 ||
      demo.id !== "d675d1e8-ad8e-4d50-a0d6-1bafe67eb5f8" ||
      demo.author !== "zingopine73518" ||
      JSON.stringify(demo.signers.slice().sort()) !== JSON.stringify(["zingopine73518", "zingosky73518"])
    )
      throw Error("Expected the two published testnet receipts");
  }
  console.log(
    "Verified",
    rows.length,
    "petition(s)",
    live ? "and current testnet bindings." : "offline with the pinned board key.",
  );
  for (const row of rows)
    console.log(row.id, row.author, "·", row.signers.length, "signatures", row.signers.join(", "));
}
if (require.main === module)
  main().catch((e) => {
    console.error("Verification failed.", e.message);
    process.exitCode = 1;
  });
module.exports = { verifySnapshot };
