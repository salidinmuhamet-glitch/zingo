// Windows x64 shortcut for the unmodified native sources at zingo-pc-3.1.1-210.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createHash } = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const unzipper = require("unzipper");

const release = "Zingo.PC-3.1.1-210-x64.zip";
const url = "https://github.com/zingolabs/zingo-pc/releases/download/zingo-pc-3.1.1-210/" + release;
const sha256 = "53f6405afa4edb3824f54deb08df4299217e71b9b639af9e14811fe270addcc1";
const root = path.join(__dirname, "..");
const files = {
  "resources/app.asar.unpacked/build/native.node": "src/native.node",
  "resources/app.asar.unpacked/node_modules/keytar/build/Release/keytar.node": "node_modules/keytar/build/Release/keytar.node",
  "resources/nym-proxy.exe": "resources/nym-proxy.exe",
};

async function main() {
  if (process.platform !== "win32" || process.arch !== "x64") throw Error("Requires Windows x64.");
  const archive = process.argv[2] || path.join(os.tmpdir(), release);
  if (!process.argv[2] && !fs.existsSync(archive)) {
    console.log("Downloading the upstream Windows release from GitHub...");
    const response = await fetch(url, { signal: AbortSignal.timeout(600000) });
    if (!response.ok) throw Error("GitHub HTTP " + response.status);
    const pending = archive + "." + process.pid + ".part";
    await pipeline(response.body, fs.createWriteStream(pending, { flags: "wx" }));
    fs.renameSync(pending, archive);
  }
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(archive)) hash.update(chunk);
  if (hash.digest("hex") !== sha256) throw Error("Unexpected SHA-256. Check the release ZIP at " + archive);
  const zip = await unzipper.Open.file(archive);
  for (const [source, target] of Object.entries(files)) {
    const entry = zip.files.find((file) => file.path === source);
    if (!entry) throw Error("Missing file in release: " + source);
    const dest = path.join(root, target);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    await pipeline(entry.stream(), fs.createWriteStream(dest));
    console.log("Verified release -> " + target);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
