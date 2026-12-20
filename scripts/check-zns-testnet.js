// Optional read-only smoke test of the real Electron bridge with the native
// parser. No wallet is opened and no transaction is constructed or broadcast.
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const os = require("node:os");
const { installZns } = require("../public/znsBridge");
const native = require("../src/native.node");

async function main() {
  const handlers = new Map();
  const resolve = installZns({
    app: { getPath: () => path.join(os.tmpdir(), "zns-read-only-smoke") },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    safeStorage: {},
    requireNative: () => native,
  });
  const name = process.argv.slice(2).find((arg) => !arg.startsWith("--")) || "zingosky73518";
  const recipient = await resolve(name);
  assert.equal(recipient.ok, true, recipient.reason);
  assert.match(recipient.address, /^utest1/);
  const parsed = JSON.parse(await native.parse_address(recipient.address));
  assert.equal(parsed.chain_name, "test");
  assert.equal(parsed.address_kind, "unified");
  console.log(`Resolved ${name} on testnet. Native parser accepted the unified address.`);
  const available = await handlers.get("zns:available")(null, name);
  assert.deepEqual(available, { ok: true, value: false });
  console.log("Availability agrees with resolution.");
  if (process.argv.includes("--directory")) {
    // This option shares the supplied public name with Zcash.me.
    const profile = await handlers.get("zns:profile")(null, name);
    assert.equal(profile.ok, true, profile.reason);
    assert.equal(profile.value.address, recipient.address);
    console.log(
      `Directory ${profile.status}. Address verified = ${profile.value.verified}. Socials = ${profile.value.socials.length}.`,
    );
  }
}

main().catch((e) => {
  console.error("ZNS testnet check failed.", e.message);
  process.exitCode = 1;
});
