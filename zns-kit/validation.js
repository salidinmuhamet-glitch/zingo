"use strict";

class ZnsError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
function fail(code) {
  throw new ZnsError(code);
}

// Match Zingo's accepted labels and reject accidental addresses before I/O.
// Validate ASCII before lowercasing to exclude Unicode case-folding lookalikes.
function canonicalName(value) {
  if (typeof value !== "string") fail("invalid-name");
  const match = /^([a-z0-9]{1,62})(?:\.(?:zec|zcash))?$/i.exec(value.trim());
  if (!match || /^(u1|utest1|uregtest1|zs1|ztestsapling|zregtestsapling|t1|t3|tm|tex)/i.test(match[1])) {
    fail("invalid-name");
  }
  return match[1].toLowerCase();
}

// Coarse gate only. The wallet's native parser validates the checksum,
// network and shielded receiver before the kit returns a payment address.
function testAddress(value) {
  return typeof value === "string" && /^utest1[a-z0-9]{20,500}$/.test(value);
}

module.exports = { canonicalName, testAddress, ZnsError, fail };
