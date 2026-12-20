"use strict";
// Minimal standalone Node.js app using `zns-kit` completely outside Zingo PC
// and Electron. Proves the 7-method contract + offline lookalike guard are
// reusable by any third-party Zcash testnet wallet or developer tool.
//
// Usage:
//   node examples/standalone-wallet.js          # offline deterministic run
//   node examples/standalone-wallet.js --live   # also resolves a live testnet name

const { createZnsKit, findLookalikes } = require("../zns-kit");
const { createRegistry } = require("../zns-kit/registry");
const { createPetitionStore } = require("../zns-kit/petitions");

const ALICE_UA = "utest1" + "a".repeat(85);
const SPOOF_UA = "utest1" + "9".repeat(85);
const BOB_UA = "utest1" + "b".repeat(85);

async function main() {
  const live = process.argv.includes("--live");

  // 1. Provide a tiny wallet adapter (no Electron, no Zingo UI, no secrets).
  const snapshot = new Map([
    ["almatymeetup", { name: "almatymeetup", address: ALICE_UA }],
    ["a1matymeetup", { name: "a1matymeetup", address: SPOOF_UA }],
    ["alice", { name: "alice", address: ALICE_UA }],
  ]);

  let memoryDb = null;
  const petitions = createPetitionStore({
    load: async () => memoryDb,
    save: async (db) => {
      memoryDb = db;
    },
  });

  const kit = createZnsKit({
    lookup: async (name) => snapshot.get(name) ?? null,
    directory: async (name) =>
      name === "alice"
        ? {
            username: "alice",
            address: ALICE_UA,
            address_verified: true,
            links: [{ url: "https://github.com/zingolabs", is_verified: true }],
          }
        : null,
    validate: async (addr) => addr.startsWith("utest1") && addr.length >= 40,
    owns: async (addr) => addr === ALICE_UA || addr === BOB_UA,
    petitions,
  });

  console.log("=== Standalone Third-Party App using zns-kit (no Electron / no Zingo) ===");

  // 2. Resolve a name (.zcash / .zec / bare label all normalize identically)
  const resolved = await kit.resolveName("Alice.zec");
  console.log("1) resolveName('Alice.zec')      ->", resolved.slice(0, 18) + "...");

  // 3. Explicit profile lookup with strict username + UA match
  const profile = await kit.getProfile("alice.zcash");
  console.log("2) getProfile('alice.zcash')     ->", {
    name: profile.name,
    verified: profile.verified,
    socials: profile.socials,
  });

  // 4. Local anti-spoofing check over snapshot names (0 network calls)
  const warnings = findLookalikes("a1matymeetup.zcash", snapshot.keys(), {
    priority: ["almatymeetup.zcash"],
  });
  console.log("3) findLookalikes('a1matymeetup')->", warnings);

  // 5. Availability check + non-broadcasting registration claim draft
  const free = await kit.isNameAvailable("mynewname.zcash");
  const draft = await kit.registerName("mynewname.zcash", BOB_UA);
  console.log("4) isNameAvailable('mynewname')  ->", free);
  console.log("5) registerName(...) memo        ->", draft.memo.slice(0, 42) + "... (never auto-sent)");

  // 6. Local petition create, sign & verify
  const pet = await kit.createPetition("alice.zcash", "Remind holders 30 days before ZNS renewal.");
  await kit.signPetition(pet.id, "alice.zcash");
  const sigs = await kit.getSignatures(pet.id);
  console.log("6) Petition created & verified   ->", {
    id: pet.id,
    signatures: sigs.length,
    allValid: sigs.every((s) => s.valid),
  });

  if (live) {
    const liveLookup = createRegistry(fetch);
    const rec = await liveLookup("almatymeetup");
    console.log("7) Live testnet snapshot lookup  ->", rec ? `${rec.name} @ block ${rec.height}` : "not-found");
  }

  console.log("OK: zns-kit ran cleanly in a standalone Node.js app.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
