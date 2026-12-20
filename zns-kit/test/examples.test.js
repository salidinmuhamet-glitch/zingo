"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const cp = require("node:child_process");

const root = path.resolve(__dirname, "../..");

test("standalone third-party wallet example runs cleanly outside Electron and Zingo", () => {
  const out = cp.execFileSync(process.execPath, ["examples/standalone-wallet.js"], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
  });
  assert.match(out, /resolveName\('Alice\.zec'\)/);
  assert.match(out, /almatymeetup/);
  assert.match(out, /OK: zns-kit ran cleanly in a standalone Node\.js app\./);
});

test("hijack & lookalike guard demo verifies send blocking and spoofing detection", () => {
  const out = cp.execFileSync(process.execPath, ["examples/hijack-guard-demo.js"], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
  });
  assert.match(out, /SEND BLOCKED before signing!/);
  assert.match(out, /confusable/);
  assert.match(out, /OK: Both mistaken-transfer protections verified\./);
});
