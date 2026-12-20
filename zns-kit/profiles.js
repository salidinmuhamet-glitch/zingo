"use strict";

const { canonicalName, fail } = require("./validation");

function socialLink(link) {
  if (typeof link?.url !== "string" || link.url.length > 250) return null;
  try {
    const url = new URL(link.url);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    // Display the real origin and path as text. Never open or fetch a
    // directory-supplied link, arbitrary avatar or user-supplied HTML.
    return { url: url.origin + url.pathname, verified: link.is_verified === true };
  } catch {
    return null;
  }
}

function profileFor(name, address, data) {
  const basic = { name, address, socials: [], verified: false };
  if (data === null) return basic;
  // The directory may return a similarly named profile, or the mainnet
  // counterpart of a testnet name. Neither establishes this recipient.
  if (typeof data?.username !== "string" || data.username.toLowerCase() !== name || data.address !== address) {
    return basic;
  }
  // /resolve documents two link lists. Some directory versions instead
  // return one list. The unverified list must never acquire a verified badge.
  const entries = new Map();
  for (const field of ["authenticated_links", "links", "unauthenticated_links"]) {
    if (!Array.isArray(data[field])) continue;
    for (const raw of data[field].slice(0, 12)) {
      const link = socialLink(raw);
      if (!link || entries.has(link.url)) continue;
      if (field === "unauthenticated_links") link.verified = false;
      entries.set(link.url, link);
    }
  }
  const socials = [...entries.values()].slice(0, 12);
  return { ...basic, socials, verified: data.address_verified === true };
}

// The seven-method kit returns only the profile. The desktop also needs to
// distinguish no profile, a different binding and a matching unverified UA.
async function readProfile(input, resolveName, directory) {
  const name = canonicalName(input);
  const address = await resolveName(name);
  const data = await directory(name);
  const profile = profileFor(name, address, data);
  const status = !data
    ? "missing"
    : typeof data.username === "string" && data.username.toLowerCase() === name && data.address === address
      ? "matched"
      : "mismatch";
  return { profile, status };
}

function createDirectory(fetchFn, apiKey = "") {
  return async (name) => {
    try {
      const endpoint = apiKey ? "resolve" : "lookup";
      const headers = { accept: "application/json" };
      if (apiKey) headers["X-API-Key"] = apiKey;
      const response = await fetchFn(`https://zcash.me/api/${endpoint}/${encodeURIComponent(name)}`, {
        headers,
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(5000),
      });
      if (response.status === 404) return null;
      if (!response.ok) fail("directory-unavailable");
      return await response.json();
    } catch {
      fail("directory-unavailable");
    }
  };
}

module.exports = { createDirectory, profileFor, readProfile };
