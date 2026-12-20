import type { Petition, Profile, ZnsKit } from "../../../zns-kit";
import { ipcRenderer } from "../../electronBridge";
import { ServerChainNameEnum } from "../appstate";
import { resolveZnsAlias, ZnsLookalike } from "../../utils/zns";

async function invoke<T>(channel: string, ...args: string[]): Promise<T> {
  const result = await ipcRenderer.invoke(channel, ...args);
  if (!result?.ok) throw new Error(result?.reason ?? "network");
  return result.value;
}

// Only testnet routes import this client. The existing Send + Quick Send
// flows share the same main-process kit through the zns:resolve channel.
export const kit: ZnsKit = {
  async resolveName(name) {
    const answer = await resolveZnsAlias(name, ServerChainNameEnum.testChainName, { fresh: true });
    if (!answer.ok) throw new Error(answer.reason);
    return answer.address;
  },
  getProfile: (name) => invoke("zns:profile", name),
  isNameAvailable: (name) => invoke("zns:available", name),
  registerName: (name, address) => invoke("zns:register", name, address),
  createPetition: (name, text) => invoke("zns:create", name, text),
  signPetition: (id, name) => invoke("zns:sign", id, name),
  getSignatures: (id) => invoke("zns:signatures", id),
};

// Listing the local store belongs to the application, outside the agreed seven operations.
export const listPetitions = () => invoke<Petition[]>("zns:list");
export const boardOrigin = () => invoke<string | null>("zns:board");
export type DeviceState = { name: string; state: "pending" | "verified" | "unverified"; expiresAt?: number };
export async function verifyDevice(name: string, request: boolean): Promise<DeviceState> {
  const result = await ipcRenderer.invoke("zns:proof", name, request);
  if (!result?.ok) throw new Error(result?.reason ?? "network");
  return result.value;
}
export type ProfileResult = {
  profile: Profile;
  status: "matched" | "missing" | "mismatch";
  lookalikes?: ZnsLookalike[];
};
export async function recipientProfile(name: string): Promise<ProfileResult> {
  const result = await ipcRenderer.invoke("zns:profile", name);
  if (!result?.ok) throw new Error(result?.reason ?? "network");
  return {
    profile: result.value,
    status: result.status ?? "matched",
    ...(Array.isArray(result.lookalikes) && result.lookalikes.length ? { lookalikes: result.lookalikes } : {}),
  };
}
export type OwnedName = { name: string; address: string; txid: string; height: number };
export const ownedName = (name: string) => invoke<OwnedName>("zns:owned", name);

const known = [
  "invalid-name",
  "not-found",
  "invalid-address",
  "taken",
  "not-owner",
  "invalid-text",
  "storage",
  "already-signed",
  "unknown-petition",
  "registry-unavailable",
  "directory-unavailable",
  "board-unavailable",
  "board-config",
  "expired-proof",
  "invalid-proof",
  "proof-required",
  "slow-down",
  "changed",
  "network",
];

export function errorKey(error: unknown): string {
  return "zns." + (error instanceof Error && known.includes(error.message) ? error.message : "network");
}
