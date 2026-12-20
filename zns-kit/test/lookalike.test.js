"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { findLookalikes, confusableSkeleton, damerauDistance1 } = require("../lookalike");

test("confusableSkeleton collapses visual ASCII lookalikes", () => {
  assert.equal(confusableSkeleton("a1matymeetup.zcash"), confusableSkeleton("almatymeetup"));
  assert.equal(confusableSkeleton("rnaria.zec"), confusableSkeleton("maria"));
  assert.equal(confusableSkeleton("0scar"), confusableSkeleton("oscar"));
  assert.equal(confusableSkeleton("vvallet"), confusableSkeleton("wallet"));
  assert.equal(confusableSkeleton("al1ce"), confusableSkeleton("alice"));
  assert.equal(confusableSkeleton("a5ia3"), confusableSkeleton("asiae"));
});

test("damerauDistance1 detects single edits and adjacent transpositions only", () => {
  assert.equal(damerauDistance1("almatymeetup", "almatymetup"), true); // deletion
  assert.equal(damerauDistance1("almatymeetup", "almatymeetupp"), true); // insertion
  assert.equal(damerauDistance1("almatymeetup", "almatymeexup"), true); // substitution
  assert.equal(damerauDistance1("almatymeetup", "amlatymeetup"), true); // transposition
  assert.equal(damerauDistance1("almatymeetup", "almatymeetup"), false); // identical
  assert.equal(damerauDistance1("zingopine73518", "zingosky73518"), false); // unrelated
  assert.equal(damerauDistance1("larch", "birch"), false); // distance 2
});

test("findLookalikes flags confusables and 1-edit typos while avoiding short/unrelated false positives", () => {
  const snapshot = [
    "almatymeetup",
    "a1matymeetup",
    "almatymetup",
    "amlatymeetup",
    "maria",
    "rnaria",
    "bob",
    "rob",
    "zingopine73518",
    "zingosky73518",
    "larch",
    "birch",
  ];

  // Visual spoof ranks ahead of plain typos and excludes exact self-match
  assert.deepEqual(findLookalikes("a1matymeetup.zcash", snapshot), [
    { name: "almatymeetup", reason: "confusable" },
  ]);

  assert.deepEqual(findLookalikes("almatymeetup.zec", snapshot), [
    { name: "a1matymeetup", reason: "confusable" },
    { name: "almatymetup", reason: "typo" },
    { name: "amlatymeetup", reason: "typo" },
  ]);

  assert.deepEqual(findLookalikes("RNARIA.ZCASH", snapshot), [{ name: "maria", reason: "confusable" }]);

  // Short 3-char names and unrelated names produce zero warnings
  assert.deepEqual(findLookalikes("bob", snapshot), []);
  assert.deepEqual(findLookalikes("zingopine73518", snapshot), []);
  assert.deepEqual(findLookalikes("larch", snapshot), []);
});

test("findLookalikes prioritizes saved contact aliases and respects limit", () => {
  const result = findLookalikes("almatymetup", ["almatymeetup", "almatymetup2", "almatymetup3"], {
    priority: ["almatymeetup.zcash"],
    limit: 2,
  });
  assert.deepEqual(result, [
    { name: "almatymeetup", reason: "typo", fromContacts: true },
    { name: "almatymetup2", reason: "typo" },
  ]);
});
