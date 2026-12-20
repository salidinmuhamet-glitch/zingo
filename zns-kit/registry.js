"use strict";

const { fail } = require("./validation");
const { createHash } = require("node:crypto");

// zcashme/zns-resolver sdk/typescript, ZNS_NETWORKS.testnet. A rotation
// requires review. The name, wallet UA and payment never go in an RPC query.
const ENDPOINT = "https://light.zcash.me/zns-testnet";
// SHA-256 of the public testnet registry viewing key in zcashname-sdk 0.19.0.
const VIEWING_KEY_HASH = "79323669051f8b56a8ad4825d91b4aa55fc7a362ee089d3db74361a069094136";
const TREASURY =
  "utest1tquw9k9qlsphhf30tau2qh758vfvf7xkvjea3rlc5mj4cjscgzfzgjeafjnl7r8tvv0akq3v2ze5q0azf4lnd4vf7kusrfensdsrr7tsgruvuqk0dv0hepnrk0pzgz3fj0mxc0lr29yf65nkwvw74gzep4792rkqa769lxl0sua09s0r";

function createRegistry(fetchFn) {
  async function rpc(method, params, signal) {
    const response = await fetchFn(ENDPOINT, {
      method: "POST",
      signal,
      redirect: "error",
      credentials: "omit",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (!response.ok) fail("network");
    const body = await response.json();
    if (body?.jsonrpc !== "2.0" || body.id !== 1 || body.error || !("result" in body)) fail("network");
    return body.result;
  }

  async function snapshot() {
    const signal = AbortSignal.timeout(10500);
    const limit = 500;
    const fetchFirst = () => Promise.all([rpc("status", [], signal), rpc("resolve", ["", limit, 0], signal)]);
    let [status, first] = await fetchFirst();
    // Right after a block the indexer can be a block behind. Retry briefly
    // within the same deadline and discard the stale records completely.
    for (const delay of [600, 1200, 2000, 2600]) {
      if (status?.synced !== false || status.treasury_address !== TREASURY) break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      signal.throwIfAborted();
      [status, first] = await fetchFirst();
    }
    if (
      status?.synced !== true ||
      status.treasury_address !== TREASURY ||
      typeof status.viewing_key !== "string" ||
      createHash("sha256").update(status.viewing_key).digest("hex") !== VIEWING_KEY_HASH
    ) {
      fail("registry-unavailable");
    }
    const names = new Map();
    let page = first;
    for (;;) {
      if (!Array.isArray(page) || page.length > limit) fail("network");
      for (const record of page) {
        if (
          !record ||
          typeof record.name !== "string" ||
          typeof record.address !== "string" ||
          names.has(record.name)
        ) {
          fail("network");
        }
        names.set(record.name, record);
      }
      if (page.length < limit) return names;
      page = await rpc("resolve", ["", limit, names.size], signal);
    }
  }

  // Share a single in-flight snapshot across batch recipients. Do not retain
  // a completed snapshot when the wallet asks to recheck a payment. Keep only
  // the bare names from the latest snapshot for local lookalike warnings.
  let pending;
  let lastNames = [];
  const lookup = async (name) => {
    if (!pending)
      pending = snapshot()
        .then((names) => {
          lastNames = [...names.keys()];
          return names;
        })
        .finally(() => {
          pending = undefined;
        });
    return (await pending).get(name) ?? null;
  };
  lookup.names = () => lastNames;
  return lookup;
}

module.exports = { createRegistry, TREASURY };
