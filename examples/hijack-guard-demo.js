"use strict";
// Reproducible demonstration of how Zingo PC x ZNS prevents mistaken or hijacked
// transfers BEFORE a transaction is signed:
//   A) Binding changed mid-flight -> pre-sign recheck blocks broadcast.
//   B) Visual lookalike spoof     -> local snapshot guard warns with 0 extra RPCs.
//
// Usage: node examples/hijack-guard-demo.js

const assert = require("node:assert/strict");
const { createZnsKit, findLookalikes } = require("../zns-kit");

const LEGIT_UA = "utest1legit" + "a".repeat(80);
const ATTACKER_UA = "utest1steal" + "x".repeat(80);

async function main() {
  console.log("=== Zingo PC x ZNS — Mistaken / Hijacked Transfer Prevention Demo ===\n");

  // --- Scenario A: Address binding changes between typing and clicking Send ---
  let currentRegistryAddress = LEGIT_UA;
  const kit = createZnsKit({
    lookup: async (name) => (name === "alice" ? { name: "alice", address: currentRegistryAddress } : null),
    directory: async () => null,
    validate: async (addr) => addr.startsWith("utest1"),
    owns: async () => false,
    petitions: { create: async () => {}, sign: async () => {}, signatures: async () => [] },
  });

  const stagedAddress = await kit.resolveName("alice.zcash");
  console.log("[A1] User types 'alice.zcash' in Send -> staged UA:", stagedAddress.slice(0, 22) + "...");

  // Attacker / transfer changes the registry record before user confirms
  currentRegistryAddress = ATTACKER_UA;
  console.log("[A2] Registry binding changes mid-flight to:       ", ATTACKER_UA.slice(0, 22) + "...");

  // Fresh pre-confirm recheck (mirrors src/components/send/recheckZnsContacts.ts)
  const freshAddress = await kit.resolveName("alice.zcash");
  const changed = freshAddress !== stagedAddress;
  assert.equal(changed, true);
  console.log("[A3] Pre-confirm recheck detected mismatch -> SEND BLOCKED before signing!\n");

  // --- Scenario B: Visual lookalike spoof caught locally from snapshot ---
  const snapshotNames = ["almatymeetup", "a1matymeetup", "maria", "rnaria", "zingopine73518", "zingosky73518"];
  const spoofWarnings = findLookalikes("a1matymeetup.zcash", snapshotNames, {
    priority: ["almatymeetup.zcash"],
  });
  assert.equal(spoofWarnings.length, 1);
  assert.equal(spoofWarnings[0].name, "almatymeetup");
  assert.equal(spoofWarnings[0].reason, "confusable");
  console.log("[B1] User types lookalike 'a1matymeetup.zcash' (digit '1' instead of 'l')");
  console.log("[B2] Local anti-spoofing guard (0 extra RPCs) flags:", spoofWarnings[0]);
  console.log("[B3] UI shows warning: 'Looks very similar to your contact almatymeetup.zcash.'\n");

  console.log("OK: Both mistaken-transfer protections verified.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
