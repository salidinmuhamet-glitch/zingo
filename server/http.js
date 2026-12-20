"use strict";
const http = require("node:http");
const { ZnsError, fail } = require("../zns-kit/validation");

async function bodyOf(req) {
  if (req.headers["content-type"] !== "application/json") fail("invalid-request");
  const parts = [];
  let total = 0;
  for await (const part of req) {
    total += part.length;
    if (total > 12000) fail("invalid-request");
    parts.push(part);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    fail("invalid-request");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) fail("invalid-request");
  return data;
}

function boardServer(board) {
  const server = http.createServer({ requestTimeout: 12000, headersTimeout: 10000 }, async (req, res) => {
    const reply = (status, data) => {
      const out = Buffer.from(JSON.stringify(data));
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Content-Length": out.length,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(out);
    };
    try {
      // This API is for wallet processes and operator CLIs, never cross-site forms.
      if (req.headers.origin || req.headers["sec-fetch-site"] === "cross-site") fail("invalid-request");
      const route = req.method + " " + req.url;
      let value;
      if (route === "GET /v1/petitions") value = board.list();
      else if (/^GET \/v1\/petitions\/[0-9a-f-]{36}$/.test(route)) value = board.entry(req.url.split("/").pop());
      else if (route === "POST /v1/challenge") value = await board.request(await bodyOf(req));
      else if (route === "POST /v1/confirm") value = await board.redeem(await bodyOf(req));
      else if (route === "POST /v1/action") value = await board.write(await bodyOf(req));
      else return reply(404, { ok: false, reason: "not-found" });
      reply(200, { ok: true, issuer: board.key, value });
    } catch (err) {
      if (err instanceof ZnsError) {
        const status =
          err.code === "already-signed" || err.code === "already-created" ? 409 : err.code === "slow-down" ? 429 : 400;
        reply(status, { ok: false, reason: err.code });
      } else reply(503, { ok: false, reason: "board-unavailable" });
    }
  });
  server.maxConnections = 48;
  return server;
}
module.exports = { boardServer };
