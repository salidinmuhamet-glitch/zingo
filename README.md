# Zingo PC × ZNS (`zns-kit`) — Zcash Build Weekend

> **Tracks:** Category VI — Developer Tools & Infrastructure (`Wallet Features & Integrations`) & Challenge — **Integrating Zcash Names into Zingo**  
> **Network:** Zcash **Testnet (TAZ)** only · **Base:** Fork of [`zingolabs/zingo-pc`](https://github.com/zingolabs/zingo-pc) (`3.1.1-210`, commit `f41bb77c`)  
> **Quick Windows Guide:** [ZNS-START.md](ZNS-START.md) · **Module Contract:** [zns-kit/index.d.ts](zns-kit/index.d.ts)

---

## 1. Team

- **Даулетбаев Нуржан (Team Lead)** — Name Resolution, Send Flow & Architecture (`resolveName`, send-screen autocomplete, pre-confirm address recheck, PR reviews)
- **Сали Димаш** — Registration, `zns-kit` & Documentation (`zns-kit/` contract & tests, `isNameAvailable` / `registerName`, "My name" registration screen & wallet naming, `README.md`)
- **Марат Даниял** — Recipient Profiles & Petitions (`getProfile`, Zcash.me Directory integration, recipient profile card, local encrypted petitions `createPetition` / `signPetition` / `getSignatures`, QA)

---

## 2. Project Description

Zingo PC × ZNS integrates **Zcash Names (ZNS)** and **Zcash.me** profiles directly into the Zingo desktop wallet on testnet, while isolating all ZNS logic in a standalone, testable module: [`zns-kit/`](zns-kit/index.js).

### What It Does
1. **Recipient Name Resolution & Pre-Confirm Verification:** Type a `.zcash` / `.zec` name (or bare label) in Send; Zingo resolves it via the ZNS testnet registry, re-checks the address right before confirmation, and blocks sending if the binding changed.
2. **Recipient Profile Card (Zcash.me):** On explicit lookup or from the payment confirmation modal, view the recipient's Zcash.me profile, social links, and verification badge — only when the returned username and testnet Unified Address match the resolved ZNS record.
3. **In-App Name Registration (ZNS Mint on Testnet):** Check name availability (`isNameAvailable`), pick an Orchard testnet address, preview the exact `ZNS:claim:1y:<name>:<address>` memo, optionally set the claimed name as the active wallet's display name (`Use as wallet name`), and stage the claim transaction in Send for explicit user review (never auto-sent).
4. **Local Name-Holder Petitions:** Create and sign petitions bound to a ZNS name whose address is controlled by the open wallet, stored locally with Electron `safeStorage` encryption.

### `zns-kit/` Contract ([zns-kit/index.d.ts](zns-kit/index.d.ts))
- `resolveName(name) → Promise<string>`
- `getProfile(name) → Promise<Profile>` (`{ name, address, socials[], verified }`)
- `isNameAvailable(name) → Promise<boolean>`
- `registerName(name, address) → Promise<ClaimDraft>` (`{ name, address, memo }`)
- `createPetition(name, text) → Promise<Petition>`
- `signPetition(id, name) → Promise<Signature>`
- `getSignatures(id) → Promise<Array<Signature & { valid: boolean }>>`

---

## 3. Zcash Integration & Privacy Model

### How Zcash Is Used
- **Testnet Shielded Transactions (TAZ):** Name registration claims (`ZNS:claim:1y:<name>:<address>`) are constructed as shielded Orchard transactions to the ZNS testnet treasury (`TREASURY` in [zns-kit/registry.js](zns-kit/registry.js)) and staged in Zingo's standard Send confirmation flow.
- **Native Address Validation & Ownership:** Behind Electron IPC ([public/znsBridge.js](public/znsBridge.js)), `zingolib` native bindings validate every resolved Unified Address (`utest1...`) and verify whether the currently open wallet owns an address before allowing registration drafts or petition signatures.
- **No Secrets Exposed:** Private keys, viewing keys, and seed phrases never leave `zingolib` / Electron main process and never enter `zns-kit/` or renderer logs.

### Privacy: Who Sees What?

| Action / Data | Who Can See It | Protected by Zcash? | Mitigation in This App |
|---|---|---|---|
| **Shielded ZEC/TAZ transfer** (amount, sender, encrypted memo) | Only sender & recipient (and ZNS Mint treasury for claim memos) | **Yes** (Orchard shielded pool) | Standard `zingolib` shielded transactions; `registerName` never auto-broadcasts. |
| **ZNS Name Registry lookup** (`https://light.zcash.me/zns-testnet`) | ZNS registry operator & network observer (sees your IP + request timing) | **No** (HTTPS JSON-RPC outside shielded pool) | Fetches a full paginated `resolve` snapshot instead of querying individual recipient names, so the server does **not** learn which specific name you are paying. Wallet UAs are never sent in RPC queries. |
| **Zcash.me Profile lookup** (`https://zcash.me/api/lookup/<name>`) | Zcash.me server (sees your IP + the queried `<name>`) | **No** (explicit HTTPS GET) | Sent **only** on explicit user action ("Look up profile" / "Check on Zcash.me"), never automatically on typing or for transaction history. Strict username + UA match enforced locally before showing links. |
| **In-app Name Registration** (`ZNS:claim:1y:<name>:<ua>`) | ZNS Mint & public ZNS registry | **No** (public name-to-address binding by design) | UI warns the user that registration publicly links the name to the chosen address and recommends using a dedicated Orchard address. |
| **Local Petitions** | Only this device | **N/A** (off-chain) | Stored locally encrypted via Electron `safeStorage` (refuses plaintext fallback). |

### Trust Assumptions
- **"Verified" status** reflects what Zcash.me Directory reports for a matching username and testnet UA; it is not an independent cryptographic identity proof.
- **ZNS Registry** (`light.zcash.me/zns-testnet`) and **ZNS Mint** (`testnet.zcashnames.com`) are trusted for testnet name-to-address state; `registry.js` checks `status.synced === true` and verifies the expected `treasury_address`.

---

## 4. Installation

### Windows x64 (Fastest Setup)
1. Install **Node.js 22 or 24** (with `npm`).
2. Clone or extract this repository into a short path (e.g. `C:\dev\zingo-pc`).
3. Run the setup script once (downloads dependencies and verifies SHA-256 of official Zingo `3.1.1-210` Windows x64 native binaries):
   ```cmd
   setup-testnet.cmd
   ```

### Linux / macOS (From Source)
Prerequisites: **Node.js >= 18** (recommended `22.18.0`), **Yarn**, **Rust (stable)**, **CMake**.
```bash
yarn setup
yarn build
```

---

## 5. Running the Project

- **Windows x64:** Double-click `start-testnet.cmd` (or run `npm run start:testnet`).
- **Linux / macOS:**
  ```bash
  npm run start:testnet
  ```
- Create or open a **Testnet (TAZ)** wallet. If you need test funds, use a Zcash testnet faucet (e.g. `https://fauzec.com/`).
- Live testnet smoke check against the public registry (optional `--directory` queries Zcash.me):
  ```bash
  node scripts/check-zns-testnet.js almatymeetup --directory
  ```

---

## 6. Testing

Run the `zns-kit` module & IPC bridge tests (16 unit tests using `node --test`, no network required):
```bash
npm run test:kit
```

Run the ZNS UI & integration tests (React Testing Library + Jest):
```bash
npm run test:zns
```

Run the full desktop test suite & build check:
```bash
npm run test:desktop
npm run script:build
```

---

## 7. Project Limitations

- **Testnet Only:** All ZNS screens, name resolution, and registration drafts are gated to `ServerChainNameEnum.testChainName` (`utest1...` addresses). Mainnet is intentionally untouched.
- **Registration Quote Entry:** The ZNS Mint 1-year fee quote is entered manually from `https://testnet.zcashnames.com/` rather than fetched automatically, and protected/access-code names are not supported.
- **No Nym Routing for ZNS HTTP:** Registry and Zcash.me HTTP requests go over clearnet HTTPS (mitigated by snapshot fetching for registry and explicit-only triggers for Zcash.me).
- **Local-Only Petitions:** Petitions are encrypted and stored on the local device (`safeStorage`); cross-device sync / on-chain petition broadcasting is out of scope for this hackathon build.
- **AI Code Disclosure:** AI coding assistants were used to help scaffold tests, UI wiring, and documentation; all code was reviewed and verified locally.

---

## 8. Demo

- **Video Demo (<= 3 min):** `[Add Telegram submission post link here]`
- **What the Demo Shows:**
  1. Looking up a testnet ZNS profile (`almatymeetup.zcash`) and verifying social links + Zcash.me badge.
  2. Typing a ZNS name in **Send**, selecting the resolved address, and viewing the profile & pre-send recheck on the confirmation screen.
  3. Checking availability on **My name**, previewing the `ZNS:claim:1y:...` memo, toggling **Use as wallet name**, and staging the testnet claim transaction.
  4. Creating and signing a local name-holder petition.

---

*For upstream Zingo PC build instructions, LavaMoat/SES details, and release notes, see [ZNS-START.md](ZNS-START.md) and the upstream [`zingolabs/zingo-pc`](https://github.com/zingolabs/zingo-pc) repository.*
