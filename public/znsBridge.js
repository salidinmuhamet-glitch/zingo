"use strict";

const path = require("node:path");
const fs = require("node:fs/promises");
const { createZnsKit } = require("../zns-kit");
const { createRegistry } = require("../zns-kit/registry");
const { createDirectory } = require("../zns-kit/profiles");
const { createPetitionStore } = require("../zns-kit/petitions");
const { fail, ZnsError } = require("../zns-kit/validation");

function localStorageAdapter(file, safeStorage) {
  async function requireEncryption() {
    if (
      !(await safeStorage.isAsyncEncryptionAvailable()) ||
      (process.platform === "linux" && safeStorage.getSelectedStorageBackend() === "basic_text")
    )
      fail("storage");
  }
  return {
    async load() {
      try {
        const data = await fs.readFile(file);
        await requireEncryption();
        const { result } = await safeStorage.decryptStringAsync(data);
        return JSON.parse(result);
      } catch (error) {
        if (error.code === "ENOENT") return null;
        fail("storage");
      }
    },
    async save(db) {
      try {
        await requireEncryption();
        const bytes = await safeStorage.encryptStringAsync(JSON.stringify(db));
        await fs.writeFile(file + ".tmp", bytes, { mode: 0o600 });
        await fs.rename(file + ".tmp", file);
      } catch {
        fail("storage");
      }
    },
  };
}

function installZns({ ipcMain, app, safeStorage, requireNative, fetchFn = fetch }) {
  const petitions = createPetitionStore(
    localStorageAdapter(path.join(app.getPath("userData"), "zns-testnet.bin"), safeStorage),
  );
  const kit = createZnsKit({
    lookup: createRegistry(fetchFn),
    directory: createDirectory(fetchFn),
    async validate(address) {
      const parsed = JSON.parse(await requireNative("parse_address").parse_address(address));
      return (
        parsed.status === "success" &&
        parsed.chain_name === "test" &&
        parsed.address_kind === "unified" &&
        parsed.receivers_available?.some((receiver) => receiver === "orchard" || receiver === "sapling")
      );
    },
    async owns(address) {
      const native = requireNative("check_my_address");
      const { kind } = JSON.parse(await native.wallet_kind());
      if (!["Loaded from seed or mnemonic phrase", "Loaded from unified spending key"].includes(kind)) return false;
      return JSON.parse(await native.check_my_address(address)).is_wallet_address === true;
    },
    petitions,
  });

  // Fixed channels only. Keep native errors, paths and wallet details out of IPC.
  const handle = (channel, action) =>
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        return { ok: true, value: await action(...args) };
      } catch (error) {
        return { ok: false, reason: error instanceof ZnsError ? error.code : "network" };
      }
    });
  handle("zns:profile", kit.getProfile);
  handle("zns:available", kit.isNameAvailable);
  handle("zns:register", kit.registerName);
  handle("zns:create", kit.createPetition);
  handle("zns:sign", kit.signPetition);
  handle("zns:signatures", kit.getSignatures);
  handle("zns:list", petitions.list);
  return async (name) => {
    try {
      return { ok: true, address: await kit.resolveName(name) };
    } catch (error) {
      const known = error instanceof ZnsError && ["not-found", "invalid-name"].includes(error.code);
      return { ok: false, reason: known ? error.code : "network" };
    }
  };
}

module.exports = { installZns };
