"use strict";

// Local anti-spoofing / lookalike detector for Zcash Names.
// Runs completely offline over names already present in the fetched registry
// snapshot and the user's address book — zero extra network queries.

const BARE_RE = /^[a-z0-9]{1,62}$/;
const SUFFIX_RE = /\.(?:zcash|zec)$/;

function normalize(input) {
  if (typeof input !== "string") return "";
  const bare = input.trim().toLowerCase().replace(SUFFIX_RE, "");
  return BARE_RE.test(bare) ? bare : "";
}

/**
 * Collapses visually confusable ASCII characters/sequences used in ZNS labels
 * (e.g. "a1matymeetup" -> "almatymeetup", "rnaria" -> "maria", "0scar" -> "oscar").
 */
function confusableSkeleton(input) {
  const bare = normalize(input);
  if (!bare) return "";
  return bare
    .replaceAll("rn", "m")
    .replaceAll("vv", "w")
    .replaceAll("cl", "d")
    .replace(/[01i538]/g, (ch) => ({ 0: "o", 1: "l", i: "l", 5: "s", 3: "e", 8: "b" })[ch]);
}

/**
 * True iff Damerau-Levenshtein distance between `a` and `b` is strictly 1
 * (one substitution, insertion, deletion, or adjacent character transposition).
 */
function damerauDistance1(a, b) {
  if (a === b) return false;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;

  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;

  if (la === lb) {
    // Adjacent transposition: a[i]a[i+1] === b[i+1]b[i]
    if (i + 1 < la && a[i] === b[i + 1] && a[i + 1] === b[i]) {
      return a.slice(i + 2) === b.slice(i + 2);
    }
    // Single substitution
    return a.slice(i + 1) === b.slice(i + 1);
  }
  // Single insertion / deletion
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/**
 * Finds registered or saved ZNS names that visually mimic or closely resemble
 * `targetInput`. Never returns `targetInput` itself.
 */
function findLookalikes(targetInput, candidates, { limit = 3, priority = [] } = {}) {
  const target = normalize(targetInput);
  if (!target || !candidates) return [];

  const prioritySet = new Set();
  for (const item of priority) {
    const clean = normalize(item);
    if (clean && clean !== target) prioritySet.add(clean);
  }

  const seen = new Set();
  const pool = [];
  for (const item of [...prioritySet, ...candidates]) {
    const clean = normalize(item);
    if (!clean || clean === target || seen.has(clean)) continue;
    seen.add(clean);
    pool.push(clean);
  }

  const targetSkel = confusableSkeleton(target);
  const matches = [];
  for (const cand of pool) {
    let reason = null;
    if (target.length >= 4 && cand.length >= 4 && targetSkel === confusableSkeleton(cand)) {
      reason = "confusable";
    } else if (target.length >= 5 && cand.length >= 5 && damerauDistance1(target, cand)) {
      reason = "typo";
    }
    if (reason) {
      const match = { name: cand, reason };
      if (prioritySet.has(cand)) match.fromContacts = true;
      matches.push(match);
    }
  }

  matches.sort((a, b) => {
    if (Boolean(b.fromContacts) !== Boolean(a.fromContacts)) return b.fromContacts ? 1 : -1;
    if (a.reason !== b.reason) return a.reason === "confusable" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return matches.slice(0, limit);
}

module.exports = { findLookalikes, confusableSkeleton, damerauDistance1 };
