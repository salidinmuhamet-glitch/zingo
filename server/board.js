"use strict";
const { DatabaseSync } = require("node:sqlite");
const { randomUUID, randomBytes, timingSafeEqual } = require("node:crypto");
const { canonicalName, fail } = require("../zns-kit/validation");
const proof = require("../zns-kit/proof");

function exact(object, fields) {
  if (
    !object ||
    typeof object !== "object" ||
    Array.isArray(object) ||
    JSON.stringify(Object.keys(object).sort()) !== JSON.stringify(fields.split(" ").sort())
  )
    fail("invalid-proof");
}

function openBoard({ filename, lookup, clock = Date.now }) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS identity (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL, registration TEXT NOT NULL,
      publicKey TEXT NOT NULL, token TEXT NOT NULL, expiresAt INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS petitions (id TEXT PRIMARY KEY, packet TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS signatures (
      id TEXT REFERENCES petitions(id), name TEXT NOT NULL, packet TEXT NOT NULL, PRIMARY KEY(id, name)
    );
  `);
  if (!db.prepare("SELECT 1 FROM identity").get()) {
    db.prepare("INSERT OR IGNORE INTO identity(id,data) VALUES (1,?)").run(JSON.stringify(proof.keys()));
  }
  const issuer = JSON.parse(db.prepare("SELECT data FROM identity WHERE id=1").get().data);
  const current = async (name) => proof.bindingOf(name, await lookup(name));
  const prune = () => db.prepare("DELETE FROM challenges WHERE expiresAt<=? OR attempts>=5").run(clock());
  const find = (id) => db.prepare("SELECT * FROM challenges WHERE id=?").get(id);
  const request = async ({ name: input, publicKey }) => {
    const name = canonicalName(input);
    try {
      proof.parseKey(publicKey);
    } catch {
      fail("invalid-proof");
    }
    const binding = await current(name);
    prune();
    const prior = db
      .prepare("SELECT id, expiresAt FROM challenges WHERE name=? AND publicKey=? AND registration=? AND address=?")
      .get(name, publicKey, binding.registration, binding.address);
    if (prior) return { ...prior };
    if (
      db.prepare("SELECT count(*) AS n FROM challenges WHERE name=?").get(name).n >= 4 ||
      db.prepare("SELECT count(*) AS n FROM challenges").get().n >= 128
    )
      fail("slow-down");
    const id = randomUUID(),
      token = randomBytes(24).toString("base64url"),
      expiresAt = clock() + proof.CHALLENGE_MS;
    db.prepare(
      "INSERT INTO challenges(id,name,address,registration,publicKey,token,expiresAt) VALUES (?,?,?,?,?,?,?)",
    ).run(id, name, binding.address, binding.registration, publicKey, token, expiresAt);
    // Only the local operator can see the delivery queue. Never include the
    // code, wallet keys or other pending requests in an HTTP response.
    return { id, expiresAt };
  };
  const redeem = async ({ id, token, signature }) => {
    if (!proof.uuid(id) || typeof token !== "string" || !/^[-_a-zA-Z0-9]{32}$/.test(token)) fail("invalid-proof");
    prune();
    const row = find(id);
    if (!row) fail("expired-proof");
    if (!proof.verify(row.publicKey, proof.responseFields(issuer.publicKey, id, token), signature))
      fail("invalid-proof");
    if (!timingSafeEqual(Buffer.from(row.token), Buffer.from(token))) {
      db.prepare("UPDATE challenges SET attempts=attempts+1 WHERE id=?").run(id);
      fail("invalid-proof");
    }
    const binding = await current(row.name);
    if (!proof.sameBinding(row, binding)) fail("changed");
    // Consume exactly once, including racing requests that waited for the same RPC.
    if (db.prepare("DELETE FROM challenges WHERE id=? AND expiresAt>? AND attempts<5").run(id, clock()).changes !== 1)
      fail("expired-proof");
    return proof.certify(issuer, row, clock());
  };
  function entry(id) {
    if (!proof.uuid(id)) fail("unknown-petition");
    const found = db.prepare("SELECT packet FROM petitions WHERE id=?").get(id);
    if (!found) fail("unknown-petition");
    return {
      petition: JSON.parse(found.packet),
      signatures: db
        .prepare("SELECT packet FROM signatures WHERE id=? ORDER BY rowid")
        .all(id)
        .map((r) => JSON.parse(r.packet)),
    };
  }
  async function write(packet) {
    exact(packet, "kind id text parent signedAt certificate signature");
    const cert = packet.certificate;
    exact(cert, "id name address registration publicKey issuedAt expiresAt signature");
    const parent = packet.kind === "sign" ? entry(packet.id).petition : null;
    if (!proof.validPacket(issuer.publicKey, packet, parent)) fail("invalid-proof");
    if (Math.abs(clock() - packet.signedAt) > 120000 || cert.expiresAt <= clock()) fail("expired-proof");
    const binding = await current(cert.name);
    if (!proof.sameBinding(cert, binding)) fail("changed");
    if (cert.expiresAt <= clock()) fail("expired-proof");
    if (parent) {
      const result = db
        .prepare("INSERT INTO signatures(id,name,packet) VALUES(?,?,?) ON CONFLICT(id,name) DO NOTHING")
        .run(packet.id, cert.name, JSON.stringify(packet));
      if (result.changes !== 1) fail("already-signed");
    } else {
      const result = db
        .prepare("INSERT INTO petitions(id,packet) VALUES(?,?) ON CONFLICT(id) DO NOTHING")
        .run(packet.id, JSON.stringify(packet));
      if (result.changes !== 1) fail("already-created");
    }
    return entry(packet.id);
  }
  function list() {
    return db
      .prepare("SELECT id FROM petitions ORDER BY rowid DESC")
      .all()
      .map((r) => entry(r.id));
  }
  function outbox() {
    prune();
    return db
      .prepare("SELECT * FROM challenges ORDER BY rowid")
      .all()
      .map((row) => ({
        id: row.id,
        name: row.name,
        address: row.address,
        expiresAt: row.expiresAt,
        memo:
          "ZNS-PETITION:1:" +
          row.id +
          ":" +
          row.token +
          "\n" +
          row.name +
          ".zcash · Zingo testnet device check. Do not share this code.",
      }));
  }
  return { key: issuer.publicKey, request, redeem, write, entry, list, outbox, close: () => db.close() };
}

module.exports = { openBoard };
