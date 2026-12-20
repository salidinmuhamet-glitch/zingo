export type Profile = {
  name: string;
  address: string;
  socials: { url: string; verified: boolean }[];
  verified: boolean;
};

export type ClaimDraft = { name: string; address: string; memo: string };
export type Petition = { id: string; name: string; text: string; createdAt: number; count: number };
export type Signature = {
  name: string;
  address: string;
  signedAt: number;
  signature: string;
  registration?: string;
  publicKey?: string;
};

export interface ZnsKit {
  resolveName(name: string): Promise<string>;
  getProfile(name: string): Promise<Profile>;
  isNameAvailable(name: string): Promise<boolean>;
  registerName(name: string, address: string): Promise<ClaimDraft>;
  createPetition(name: string, text: string): Promise<Petition>;
  signPetition(id: string, name: string): Promise<Signature>;
  getSignatures(id: string): Promise<Array<Signature & { valid: boolean }>>;
}

export interface ZnsAdapters {
  lookup(name: string): Promise<{ name: string; address: string } | null>;
  validate(address: string): Promise<boolean>;
  owns(address: string): Promise<boolean>;
  directory(name: string): Promise<unknown>;
  petitions: {
    create(name: string, address: string, text: string): Promise<Petition>;
    sign(id: string, name: string, address: string): Promise<Signature>;
    signatures: ZnsKit["getSignatures"];
  };
}

export type LookalikeMatch = {
  name: string;
  reason: "confusable" | "typo";
  fromContacts?: boolean;
};

export function createZnsKit(adapters: ZnsAdapters): ZnsKit;
export function findLookalikes(
  target: string,
  candidates: Iterable<string>,
  options?: { limit?: number; priority?: Iterable<string> },
): LookalikeMatch[];
