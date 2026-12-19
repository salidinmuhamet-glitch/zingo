"use strict";

const { fail } = require("./validation");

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
  const socials = Array.isArray(data.links) ? data.links.slice(0, 12).map(socialLink).filter(Boolean) : [];
  return { ...basic, socials, verified: data.address_verified === true };
}

function createDirectory(fetchFn) {
  return async (name) => {
    try {
      const response = await fetchFn(`https://zcash.me/api/lookup/${encodeURIComponent(name)}`, {
        headers: { accept: "application/json" },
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

module.exports = { createDirectory, profileFor };
