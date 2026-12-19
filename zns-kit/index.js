"use strict";

const { canonicalName, fail, testAddress } = require("./validation");
const { profileFor } = require("./profiles");
const { petitionMethods } = require("./petitions");
const { TREASURY } = require("./registry");

/**
 * A wallet adapter supplies native validation and ownership checks. No renderer,
 * wallet secrets or global client state enter the public interface.
 */
function createZnsKit({ lookup, directory, validate, owns, petitions }) {
  async function resolveName(input) {
    const name = canonicalName(input);
    const record = await lookup(name);
    if (record === null) fail("not-found");
    if (record?.name !== name || !testAddress(record.address) || !(await validate(record.address))) {
      fail("invalid-address");
    }
    return record.address;
  }

  async function isNameAvailable(input) {
    try {
      await resolveName(input);
      return false;
    } catch (error) {
      if (error.code === "not-found") return true;
      throw error;
    }
  }

  async function getProfile(input) {
    const name = canonicalName(input);
    const address = await resolveName(name);
    return profileFor(name, address, await directory(name));
  }

  // A claim is a draft for Zingo's normal review flow. Only the mint can
  // finalize it. Never auto-send, guess a price or accept a treasury from IPC.
  async function registerName(input, address) {
    const name = canonicalName(input);
    if (!testAddress(address) || !(await validate(address))) fail("invalid-address");
    if (!(await isNameAvailable(name))) fail("taken");
    if (!(await owns(address))) fail("not-owner");
    const memo = `ZNS:claim:1y:${name}:${address}`;
    if (Buffer.byteLength(memo, "utf8") > 512) fail("invalid-address");
    return { name, address: TREASURY, memo };
  }

  return Object.freeze({
    resolveName,
    getProfile,
    isNameAvailable,
    registerName,
    ...petitionMethods({ resolveName, owns, petitions }),
  });
}

module.exports = { createZnsKit };
