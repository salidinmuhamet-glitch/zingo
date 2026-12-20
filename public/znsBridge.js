"use strict";

const path = require("node:path");
const fs = require("node:fs/promises");
const { createZnsKit } = require("../zns-kit");
const { createRegistry } = require("../zns-kit/registry");
const { createDirectory, readProfile } = require("../zns-kit/profiles");
const { createPetitionStore } = require("../zns-kit/petitions");
const { createBoardClient } = require("../zns-kit/board-client");
const { canonicalName, fail, ZnsError } = require("../zns-kit/validation");
const { findLookalikes } = require("../zns-kit/lookalike");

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

function installZns({
  ipcMain,
  app,
  safeStorage,
  requireNative,
  fetchFn = fetch,
  directoryKey = "",
  boardUrl,
  boardKey,
}) {
  let petitions = createPetitionStore(
    localStorageAdapter(path.join(app.getPath("userData"), "zns-testnet.bin"), safeStorage),
  );
  const lookup = createRegistry(fetchFn);
  const directory = createDirectory(fetchFn, directoryKey);
  const adapters = {
    lookup,
    directory,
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
  };
  if (boardUrl || boardKey) {
    petitions = createBoardClient({
      url: boardUrl,
      key: boardKey,
      storage: localStorageAdapter(path.join(app.getPath("userData"), "zns-devices.bin"), safeStorage),
      fetchFn,
      lookup,
      owns: async (address) => (await adapters.validate(address)) && (await adapters.owns(address)),
      messages: async () => {
        const native = requireNative("get_value_transfers");
        return JSON.parse(await native.get_value_transfers()).value_transfers;
      },
    });
    adapters.petitions = petitions;
  }
  const kit = createZnsKit(adapters);

  // Fixed channels only. Keep native errors, paths and wallet details out of IPC.
  const handle = (channel, action, serialize = (value) => ({ value })) =>
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        return { ok: true, ...serialize(await action(...args)) };
      } catch (error) {
        return { ok: false, reason: error instanceof ZnsError ? error.code : "network" };
      }
    });
  handle(
    "zns:profile",
    (name) => readProfile(name, kit.resolveName, directory),
    ({ profile, status }) => {
      const lookalikes = findLookalikes(profile.name, typeof lookup.names === "function" ? lookup.names() : []);
      return lookalikes.length ? { value: profile, status, lookalikes } : { value: profile, status };
    },
  );
  handle("zns:owned", async (input) => {
    const name = canonicalName(input);
    const record = await lookup(name);
    if (!record) fail("not-found");
    if (record.name !== name || !record.address.startsWith("utest1") || !(await adapters.validate(record.address)))
      fail("invalid-address");
    if (!(await adapters.owns(record.address))) fail("not-owner");
    return { name, address: record.address, txid: record.txid, height: record.height };
  });
  handle("zns:available", kit.isNameAvailable);
  handle("zns:register", kit.registerName);
  handle("zns:create", kit.createPetition);
  handle("zns:sign", kit.signPetition);
  handle("zns:signatures", kit.getSignatures);
  handle("zns:list", petitions.list);
  handle("zns:board", () => petitions.origin || null);
  handle("zns:proof", (name, request) => {
    if (!petitions.verifyDevice) fail("board-config");
    return petitions.verifyDevice(name, request === true);
  });
  return async (name) => {
    try {
      const address = await kit.resolveName(name);
      const lookalikes = findLookalikes(name, typeof lookup.names === "function" ? lookup.names() : []);
      return lookalikes.length ? { ok: true, address, lookalikes } : { ok: true, address };
    } catch (error) {
      const known = error instanceof ZnsError && ["not-found", "invalid-name"].includes(error.code);
      return { ok: false, reason: known ? error.code : "network" };
    }
  };
}

module.exports = { installZns };
