"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { openBoard } = require("../../server/board");
const { boardServer } = require("../../server/http");
const { createZnsKit } = require("..");
const { createBoardClient } = require("../board-client");
const proof = require("../proof");

const alice = "utest1" + "q".repeat(104);
const bob = "utest1" + "p".repeat(104);
async function fixture(t) {
  let time = Date.now();
  const clock = () => time;
  const records = {
    alice: { name: "alice", address: alice, txid: "a".repeat(64) },
    bob: { name: "bob", address: bob, txid: "b".repeat(64) },
  };
  const lookup = async (name) => records[name] || null;
  const board = openBoard({ filename: ":memory:", lookup, clock });
  const server = boardServer(board);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    board.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  function wallet(name) {
    const inbox = [];
    let data;
    const owns = async (ua) => records[name].address === ua;
    const storage = {
      load: async () => structuredClone(data),
      save: async (next) => {
        data = structuredClone(next);
      },
    };
    const client = createBoardClient({
      url: origin,
      key: board.key,
      storage,
      fetchFn: fetch,
      lookup,
      owns,
      messages: async () => inbox,
      clock,
    });
    const kit = createZnsKit({ owns, lookup, validate: async () => true, petitions: client });
    const check = (request = false) => client.verifyDevice(name, request);
    async function enroll() {
      assert.equal((await check(true)).state, "pending");
      const msg = board.outbox().find((m) => m.name === name);
      assert.equal(msg.address, records[name].address);
      inbox.push({ kind: "received", status: "confirmed", memos: [msg.memo] });
      assert.equal((await check()).state, "verified");
      return msg;
    }
    return { client, kit, check, enroll, inbox, device: () => Object.values(data)[0] };
  }
  return {
    origin,
    board,
    records,
    wallet,
    advance: (seconds) => {
      time += seconds * 1000;
    },
  };
}

test("two wallets on separate clients verify, sign once each and independently check the signed text", async (t) => {
  const { board, wallet } = await fixture(t);
  const a = wallet("alice"),
    b = wallet("bob");
  await assert.rejects(a.kit.createPetition("alice", "New docs"), { code: "proof-required" });
  await assert.rejects(b.client.verifyDevice("alice", true), { code: "not-owner" });
  await a.enroll();
  await b.enroll();
  assert.equal(board.outbox().length, 0);
  const item = await a.kit.createPetition("Alice.zec", "New docs");
  assert.deepEqual((await b.client.list())[0], item);
  await a.kit.signPetition(item.id, "alice");
  await b.kit.signPetition(item.id, "BOB.zcash");
  await assert.rejects(b.kit.signPetition(item.id, "bob.zec"), { code: "already-signed" });
  const receipts = await a.kit.getSignatures(item.id);
  assert.deepEqual(
    receipts.map((r) => [r.name, r.valid]),
    [
      ["alice", true],
      ["bob", true],
    ],
  );
  assert.deepEqual(receipts, await b.kit.getSignatures(item.id));
  const publicData = board.entry(item.id);
  assert.doesNotMatch(JSON.stringify(publicData), /secret|token|ZNS-PETITION:1:/);
  assert.equal(proof.inspect(board.key, publicData).summary.count, 2);
  publicData.signatures[0].text = "Other text";
  assert.equal(proof.inspect(board.key, publicData).entries[0].valid, false);
  publicData.petition.text = "Edited after signing";
  assert.throws(() => proof.inspect(board.key, publicData), { code: "invalid-proof" });
});

test("one code cannot be replayed and sent or unconfirmed memos cannot prove receipt", async (t) => {
  const { board, wallet } = await fixture(t);
  const a = wallet("alice");
  const pending = await a.check(true);
  assert.equal(pending.state, "pending");
  assert.deepEqual(await a.check(true), pending);
  const [{ memo, id }] = board.outbox();
  const token = memo.split(":")[3].split("\n")[0];
  assert(!JSON.stringify(pending).includes(token));
  a.inbox.push(
    { kind: "sent", status: "confirmed", memos: [memo] },
    { kind: "received", status: "mempool", memos: [memo] },
  );
  assert.equal((await a.check()).state, "pending");
  const outsider = proof.keys();
  const fields = proof.responseFields(board.key, id, token);
  await assert.rejects(board.redeem({ id, token, signature: proof.sign(outsider.secret, fields) }), {
    code: "invalid-proof",
  });
  const first = { id, token, signature: proof.sign(a.device().secret, fields) };
  const results = await Promise.allSettled([board.redeem(first), board.redeem(first)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await assert.rejects(board.redeem(first), { code: "expired-proof" });
  // The server consumed the token, but this client never received the reply.
  a.inbox.push({ kind: "received", status: "confirmed", memos: [memo] });
  await assert.rejects(a.check(), { code: "expired-proof" });
  assert.equal((await a.check()).state, "unverified");
  await a.enroll();
});

test("a new registration at the same address revokes the old device; old receipts stay verifiable", async (t) => {
  const { board, wallet, records } = await fixture(t);
  const a = wallet("alice");
  await a.enroll();
  const item = await a.kit.createPetition("alice", "Improve the testnet UX");
  const packet = proof.createPacket(board.key, a.device(), board.entry(item.id).petition);
  records.alice.txid = "c".repeat(64);
  await assert.rejects(board.write(packet), { code: "changed" });
  await assert.rejects(a.kit.signPetition(item.id, "alice"), { code: "proof-required" });
  assert.equal(proof.inspect(board.key, board.entry(item.id)).summary.name, "alice");
});

test("SQLite enforces uniqueness even when concurrent copies arrive from two clients", async (t) => {
  const { board, wallet } = await fixture(t);
  const a = wallet("alice");
  await a.enroll();
  const item = await a.kit.createPetition("alice", "One name, one signature");
  const packet = proof.createPacket(board.key, a.device(), board.entry(item.id).petition);
  const results = await Promise.allSettled([board.write(packet), board.write(packet)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.find((r) => r.status === "rejected").reason.code, "already-signed");
  assert.equal(board.entry(item.id).signatures.length, 1);
});

test("stale challenges and expired certificates cannot authorize new signatures", async (t) => {
  const { board, wallet, advance } = await fixture(t);
  const a = wallet("alice");
  await a.check(true);
  advance(1801);
  assert.deepEqual(board.outbox(), []);
  assert.equal((await a.check()).state, "unverified");
  await a.enroll();
  advance(86401);
  await assert.rejects(a.kit.createPetition("alice", "Expired"), { code: "proof-required" });
});

test("the endpoint rejects foreign origins and never exposes the operator outbox over HTTP", async (t) => {
  const { origin, board } = await fixture(t);
  const response = await fetch(origin + "/v1/challenge", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://example.org" },
    body: "{}",
  });
  assert.equal(response.status, 400);
  assert.equal((await fetch(origin + "/v1/outbox")).status, 404);
  assert.equal((await fetch(origin + "/v1/challenge", { method: "POST", body: "text" })).status, 400);
  assert.throws(() => createBoardClient({ url: "http://example.org", key: board.key }), { code: "board-config" });
  assert.throws(() => createBoardClient({ url: "https://host/path", key: board.key }), { code: "board-config" });
  const untrusted = createBoardClient({ url: origin, key: proof.keys().publicKey, fetchFn: fetch });
  await assert.rejects(untrusted.list(), { code: "invalid-proof" });
});
