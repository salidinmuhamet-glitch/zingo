"use strict";
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { openBoard } = require("../server/board");
const { boardServer } = require("../server/http");
const { createRegistry } = require("../zns-kit/registry");
const { inspect } = require("../zns-kit/proof");
const { spawn } = require("node:child_process");

const home = path.resolve(
  process.env.ZNS_BOARD_HOME || path.join(process.env.APPDATA || os.homedir(), "Zingo ZNS Testnet", "Board"),
);
const file = path.join(home, "petitions.sqlite");
function start() {
  const command = process.argv[2] || "serve";
  if (!["serve", "outbox", "launch", "export", "key"].includes(command)) throw Error("Unknown board command");
  const launch = () => {
    const env = { ...process.env, ZINGO_ZNS_TESTNET: "1" };
    delete env.ELECTRON_RUN_AS_NODE;
    const app = spawn(require("electron"), ["."], {
      stdio: "inherit",
      windowsHide: true,
      env,
      cwd: path.resolve(__dirname, ".."),
    });
    return app;
  };
  if (command === "launch" && process.env.ZNS_BOARD_URL) {
    if (!process.env.ZNS_BOARD_KEY) throw Error("A pinned ZNS_BOARD_KEY is required with ZNS_BOARD_URL");
    const app = launch();
    app.on("exit", (code) => {
      process.exitCode = code ?? 1;
    });
    return;
  }

  if (!["serve", "launch"].includes(command) && !fs.existsSync(file)) throw Error("Start the board first.");
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const board = openBoard({ filename: file, lookup: createRegistry(fetch) });
  if (command === "outbox") {
    // This output contains secrets. It is intentionally separate from HTTP
    // and from the server log. Copy the memo only into an operator wallet.
    const queue = board.outbox();
    if (queue.length === 0) console.log("No pending verifications.");
    for (const msg of queue) {
      console.log("TESTNET ONLY · " + msg.name + " · expires " + new Date(msg.expiresAt).toISOString());
      console.log(msg.address);
      console.log(msg.memo);
    }
    board.close();
    return;
  }
  if (command === "key") {
    console.log(board.key);
    board.close();
    return;
  }
  if (command === "export") {
    const records = board.list();
    for (const record of records) {
      const { entries } = inspect(board.key, record);
      if (entries.some((s) => !s.valid)) throw Error("Invalid signature in board");
    }
    const snapshot = JSON.stringify({ issuer: board.key, records }, null, 2) + "\n";
    if (process.argv[3] === "--out") {
      if (!process.argv[4]) throw Error("Specify a new JSON filename after --out");
      fs.writeFileSync(process.argv[4], snapshot, { encoding: "utf8", flag: "wx" });
    } else process.stdout.write(snapshot);
    board.close();
    return;
  }

  const port = command === "launch" ? 0 : Number(process.env.ZNS_BOARD_PORT || 47838);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error("Invalid ZNS_BOARD_PORT");
  const server = boardServer(board);
  server.once("close", () => board.close());
  server.on("error", (e) => {
    console.error("Cannot start ZNS board:", e.code);
    process.exitCode = 1;
  });
  server.listen(port, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + server.address().port;
    if (command === "serve") {
      console.log("ZNS board · testnet\nZNS_BOARD_URL=" + url + "\nZNS_BOARD_KEY=" + board.key);
      return;
    }
    process.env.ZNS_BOARD_URL = url;
    process.env.ZNS_BOARD_KEY = board.key;
    const child = launch();
    child.once("exit", (code) => {
      process.exitCode = code ?? 1;
      server.close();
    });
    child.once("error", () => {
      process.exitCode = 1;
      server.close();
    });
  });
}
if (require.main === module) start();
