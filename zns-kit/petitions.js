"use strict";

const { generateKeyPairSync, createPublicKey, randomUUID, sign, verify } = require("node:crypto");
const { canonicalName, fail } = require("./validation");

// The local installation attests to an ownership check, not a signature
// made with a Zcash spending key. No seed or viewing key is requested.
function payload(petition, holder) {
  return Buffer.from(
    JSON.stringify([
      "zns-petition/testnet/1",
      petition.id,
      petition.name,
      petition.address,
      petition.text,
      petition.createdAt,
      holder.name,
      holder.address,
      holder.signedAt,
    ]),
  );
}

function createPetitionStore({ load, save }) {
  // Keep the duplicate check and the encrypted file replacement in one
  // serialized operation, even if two windows finish lookups concurrently.
  let queue = Promise.resolve();
  function access(write, action) {
    const operation = queue.then(async () => {
      const db = (await load()) ?? { items: [] };
      if (!Array.isArray(db.items)) fail("storage");
      if (write && !db.key) {
        const { privateKey } = generateKeyPairSync("ed25519");
        db.key = privateKey.export({ type: "pkcs8", format: "pem" });
      }
      const result = action(db);
      if (write) await save(db);
      return result;
    });
    queue = operation.catch(() => {});
    return operation;
  }

  function find(db, id) {
    const item = db.items.find((p) => p.id === id);
    if (!item) fail("unknown-petition");
    return item;
  }

  function summary({ id, name, text, createdAt, signatures }) {
    return { id, name, text, createdAt, count: signatures.length };
  }

  return {
    list: () => access(false, (db) => db.items.map(summary)),
    create: (name, address, text) =>
      access(true, (db) => {
        const item = { id: randomUUID(), name, address, text, createdAt: Date.now(), signatures: [] };
        db.items.unshift(item);
        return summary(item);
      }),
    sign: (id, name, address) =>
      access(true, (db) => {
        const item = find(db, id);
        if (item.signatures.some((entry) => entry.name === name)) fail("already-signed");
        const holder = { name, address, signedAt: Date.now() };
        const signature = sign(null, payload(item, holder), db.key).toString("base64");
        item.signatures.push({ ...holder, signature });
        return { ...holder, signature };
      }),
    signatures: (id) =>
      access(false, (db) => {
        const item = find(db, id);
        const publicKey = createPublicKey(db.key);
        return item.signatures.map((entry) => ({
          ...entry,
          valid: verify(null, payload(item, entry), publicKey, Buffer.from(entry.signature, "base64")),
        }));
      }),
  };
}

function petitionMethods({ resolveName, owns, petitions }) {
  async function holder(input) {
    const name = canonicalName(input);
    const address = await resolveName(name);
    if (!(await owns(address))) fail("not-owner");
    return { name, address };
  }
  return {
    async createPetition(input, text) {
      if (typeof text !== "string" || !text.trim() || text.trim().length > 512) fail("invalid-text");
      const { name, address } = await holder(input);
      return petitions.create(name, address, text.trim());
    },
    async signPetition(id, input) {
      if (typeof id !== "string" || id.length !== 36) fail("unknown-petition");
      const { name, address } = await holder(input);
      return petitions.sign(id, name, address);
    },
    async getSignatures(id) {
      if (typeof id !== "string" || id.length !== 36) fail("unknown-petition");
      return petitions.signatures(id);
    },
  };
}

module.exports = { createPetitionStore, petitionMethods };
