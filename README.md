# Zingo PC × ZNS (`zns-kit`) — Zcash Build Weekend

> **Human-readable `.zcash` / `.zec` names, in-app registration, and verifiable petitions inside Zingo PC — privately, without touching mainnet.**

![Network: Zcash Testnet (TAZ)](https://img.shields.io/badge/Network-Zcash%20Testnet%20(TAZ)-89E6BB?style=flat-square&labelColor=10171C)
![zns-kit tests: 34/34 passing](https://img.shields.io/badge/zns--kit%20tests-34%2F34%20passing-89E6BB?style=flat-square&labelColor=10171C)
![ZNS UI tests: 214/214 passing](https://img.shields.io/badge/ZNS%20UI%20tests-214%2F214%20passing-89E6BB?style=flat-square&labelColor=10171C)
![Desktop suite: 2194 passing](https://img.shields.io/badge/desktop%20suite-2%2C194%20passing-89E6BB?style=flat-square&labelColor=10171C)
![Languages: EN RU ES PT TR](https://img.shields.io/badge/languages-EN%20%7C%20RU%20%7C%20ES%20%7C%20PT%20%7C%20TR-8FB4E6?style=flat-square&labelColor=10171C)
![License: MIT](https://img.shields.io/badge/license-MIT-A1B2B9?style=flat-square&labelColor=10171C)

> **Tracks:** Category VI — Developer Tools & Infrastructure (`Wallet Features & Integrations`) & Challenge — **Integrating Zcash Names into Zingo**  
> **Base:** Fork of [`zingolabs/zingo-pc`](https://github.com/zingolabs/zingo-pc) (`3.1.1-210`, commit `f41bb77c`)  
> **Quick Links:** [Windows Guide (RU)](ZNS-START.md) · [Module Contract (`zns-kit/index.d.ts`)](zns-kit/index.d.ts) · [Design System (`DESIGN.md`)](DESIGN.md) · [Judge Quick Checks](#try-without-opening-a-wallet-judge-quick-checks)

---

## Why This Matters

Paying in Zcash today is unforgiving: Unified Addresses are **100+ characters long** (`utest1...`), impossible to memorize, easy to mistype, and give the sender zero visual context about the recipient. Most naive "name lookup" integrations solve this by sending every typed name straight to a central API — leaking **who you are about to pay** and quietly weakening Zcash's privacy.

**Zingo PC × ZNS** fixes the usability problem *without* trading away privacy or wallet security:

| Pain Point in Zcash | How Zingo PC × ZNS Solves It |
|---|---|
| **Unreadable 100+ char addresses** | Type a `.zcash` / `.zec` name (or bare label) right in **Send**; Zingo resolves it to a validated testnet UA and re-checks the binding immediately before signing. |
| **Lookalike / spoofing names** | Local anti-spoofing guard ([`zns-kit/lookalike.js`](zns-kit/lookalike.js)) checks visual confusables (`0↔o`, `1↔l↔i`, `rn↔m`, `vv↔w`) and 1-char typos/transpositions against the already-fetched snapshot and saved contacts — **zero extra network requests**. |
| **Lookup privacy leaks** | Registry lookups fetch a **full paginated snapshot** instead of querying a single recipient name — the server never learns who you are paying. |
| **Hidden third-party tracking** | **Zcash.me** profile lookups are **strictly opt-in** (button click only), with `redirect: "error"`, `credentials: "omit"`, and social links rendered as **plain text only** (never fetched or auto-opened). |
| **Manual, error-prone name minting** | **My name** verifies `synced === true` and the exact `treasury_address`, warns that the binding is public, drafts the exact `ZNS:claim:1y:<name>:<address>` memo, and **never broadcasts automatically**. |
| **No safe way to prove name ownership** | Optional petition board verifies wallet control via a **one-time shielded memo code** (max 5 attempts, atomic delete), signs with a **separate Ed25519 device key**, enforces SQLite uniqueness, and lets anyone verify receipts **offline** — wallet keys never leave Zingo. |
| **Tight coupling to one wallet UI** | All ZNS logic lives inside standalone [`zns-kit/`](zns-kit/index.js) with a 7-method TypeScript contract ([`zns-kit/index.d.ts`](zns-kit/index.d.ts)) reusable across Zcash wallets. |

---

## What's Inside (Core Features & Hardening)

1. **Private Name Resolution, Lookalike Guard & Pre-Confirm Recheck**
   - Supports `.zcash`, `.zec`, and bare labels; raw addresses (`u1...`, `utest1...`, `zs1...`, `t1...`, `tex...`) are rejected upfront in name fields ([`zns-kit/validation.js`](zns-kit/validation.js)).
   - Full paginated snapshot resolution ([`zns-kit/registry.js`](zns-kit/registry.js)) prevents per-recipient query leakage.
   - **Local Anti-Spoofing / Lookalike Guard** ([`zns-kit/lookalike.js`](zns-kit/lookalike.js)): automatically flags visual lookalikes (`a1matymeetup` vs `almatymeetup`, `rnaria` vs `maria`, `0↔o`, `1↔l↔i`, `5↔s`, `3↔e`, `8↔b`, `rn↔m`, `vv↔w`, `cl↔d`) and 1-edit Damerau–Levenshtein typos against the fetched registry snapshot and saved contacts, showing a warning in **Send**, **Recipient Profile**, and **Send Confirmation** in all 5 languages without making a single extra RPC call.
   - Native `zingolib` validation behind Electron IPC ([`public/znsBridge.js`](public/znsBridge.js)) verifies every `utest1...` address and wallet ownership.
   - Re-checks the binding right before Send confirmation and **blocks sending** if the address changed ([`recheckZnsContacts.ts`](src/components/send/recheckZnsContacts.ts)).

2. **Opt-in Recipient Profiles (Zcash.me)**
   - Triggered **only** on explicit user action ("Look up profile" / "Check on Zcash.me") — never while typing or for history.
   - Strict username + testnet UA match enforced locally before displaying badges or links ([`zns-kit/profiles.js`](zns-kit/profiles.js)).
   - `redirect: "error"` and `credentials: "omit"` on outbound requests; social links shown strictly as `origin + pathname` text (never auto-opened).
   - Honest warning + full address when no matching profile exists.

3. **In-App Name Registration (ZNS Mint on Testnet)**
   - Checks `status.synced === true` and exact `treasury_address` (retries briefly if the indexer lags by a block; **never** reports "available" when unsynced).
   - Dedicated Orchard address picker, clear public-binding warning, exact `ZNS:claim:1y:<name>:<address>` memo preview, and manual 1-year TAZ quote entry.
   - One-click **Use as wallet name** label toggle; stages the claim transaction in Send for explicit user review (never auto-sent).

4. **Name-Holder Petitions & Offline-Verifiable Proofs**
   - **Local mode (default):** encrypted on-device with Electron `safeStorage` — refuses plaintext fallback (including `basic_text` on Linux).
   - **Optional shared testnet board** ([`server/board.js`](server/board.js), [`server/http.js`](server/http.js), [`zns-kit/board-client.js`](zns-kit/board-client.js), [`zns-kit/proof.js`](zns-kit/proof.js)):
     - One-time challenge sent via **shielded memo**, capped at **5 attempts**, **4 per name / 128 total**, deleted atomically on redeem (replay-proof).
     - Separate per-device **Ed25519** signing key — seed phrases and wallet keys never leave Zingo.
     - Re-registering a name (even to the same address) **revokes the old device certificate** for new signatures while keeping older historical receipts verifiable.
     - SQLite uniqueness rejects duplicate signatures per petition/name.
     - HTTP server rejects foreign `Origin` / `cross-site` requests and never exposes the operator `outbox`.
   - Exported snapshots verify completely **offline** with no wallet or private keys (`npm run verify:demo`).

5. **Redesigned Graphite + Mint Desktop UI ([`DESIGN.md`](DESIGN.md))**
   - Refreshed app shell, Dashboard (ridgeline balance card), Entry / Lock / Loading screens, Add Wallet, Send confirmation review, and all three ZNS screens.
   - Bundled **local `Manrope` fonts** and **local illustrations** (zero external font/image requests), keyboard focus indicators, and **5 languages** (`en`, `ru`, `es`, `pt`, `tr`).
   - All binary assets (`*.webp`, `*.woff2`, `*.gif`, `*.ttf`, `*.otf`) protected as binary in [`.gitattributes`](.gitattributes).

---

## Architecture

```mermaid
flowchart LR
  UI["Renderer UI\n(React + Manrope, 5 langs)"] -->|"contextBridge IPC\n(no keys in renderer)"| IPC["public/znsBridge.js\n(Electron Main)"]
  IPC --> KIT["zns-kit/\n(7-method contract)"]
  IPC --> NATIVE["zingolib (native.node)\nvalidate & ownership"]
  IPC --> SAFE["Electron safeStorage\n(no plaintext fallback)"]
  KIT -->|"Full snapshot\nJSON-RPC"| REG["ZNS Testnet Registry\nlight.zcash.me/zns-testnet"]
  KIT -->|"Opt-in GET\nno redirects/cookies"| DIR["Zcash.me Directory\nzcash.me/api/lookup"]
  KIT -->|"Pinned key\nEd25519 receipts"| BOARD["Optional Petition Board\nserver/board.js (SQLite)"]
```

### `zns-kit/` Contract ([`zns-kit/index.d.ts`](zns-kit/index.d.ts))

```ts
resolveName(name: string): Promise<string>;
getProfile(name: string): Promise<Profile>; // { name, address, socials[], verified }
isNameAvailable(name: string): Promise<boolean>;
registerName(name: string, address: string): Promise<ClaimDraft>; // { name, address, memo }
createPetition(name: string, text: string): Promise<Petition>;
signPetition(id: string, name: string): Promise<Signature>;
getSignatures(id: string): Promise<Array<Signature & { valid: boolean }>>;

// Pure offline anti-spoofing helper exported alongside createZnsKit:
findLookalikes(target: string, candidates: Iterable<string>, options?: { limit?: number; priority?: Iterable<string> }): LookalikeMatch[];
```

---

## Privacy: Naive Lookup vs Zingo PC × ZNS

Most wallet name integrations query the resolver with the exact recipient name as you type — turning the registry server into a live graph of **who is paying whom**:

```text
Naive per-name resolver (what the server sees in its logs):
  14:02:11  IP 203.0.113.42  GET /resolve/bob.zcash        <-- leaks recipient!
  14:02:12  IP 203.0.113.42  GET /profile/bob              <-- auto-queried on typing!
  14:02:19  IP 203.0.113.42  GET /resolve/hospital.zcash   <-- full payment-intent history!

Zingo PC × ZNS (what the servers actually see):
  14:02:11  IP 203.0.113.42  POST /zns-testnet resolve("", 500, 0)  <-- full snapshot only;
                                                                        recipient resolved locally!
  (no request to zcash.me unless the user explicitly clicks "Check on Zcash.me")
  (lookalike check runs 100% locally over the snapshot + address book — 0 extra requests)
```

### Who Sees What?

| Action / Data | Who Can See It | Protected by Zcash? | Mitigation in This App |
|---|---|---|---|
| **Shielded ZEC/TAZ transfer** (amount, sender, encrypted memo) | Only sender & recipient (and ZNS Mint treasury for claim memos) | **Yes** (Orchard shielded pool) | Standard `zingolib` shielded transactions; `registerName` never auto-broadcasts. |
| **ZNS Name Registry lookup** (`https://light.zcash.me/zns-testnet`) | ZNS registry operator & network observer (IP + timing) | **No** (HTTPS JSON-RPC) | Downloads a full paginated `resolve` snapshot instead of querying individual names. Wallet UAs are never sent. |
| **Zcash.me Profile lookup** (`https://zcash.me/api/lookup/<name>`) | Zcash.me server (IP + queried `<name>`) | **No** (explicit HTTPS GET) | Triggered **only** by explicit user click. `redirect: "error"`, `credentials: "omit"`, strict username + UA match, plain-text links. |
| **In-app Name Registration** (`ZNS:claim:1y:<name>:<ua>`) | ZNS Mint & public ZNS registry | **No** (public binding by design) | UI warns user that registration publicly links name to address and suggests a dedicated Orchard address. |
| **Local Petitions** *(default)* | Only this device | **N/A** (off-chain) | Encrypted locally via Electron `safeStorage` (refuses plaintext fallback). |
| **Shared Petition Board** *(optional)* | Board operator (`ZNS_BOARD_URL`) & snapshot viewers | **Challenge only** (shielded memo) | Separate Ed25519 device key; wallet keys/seeds never leave Zingo; pinned `ZNS_BOARD_KEY` + SQLite uniqueness + max 5 tries. |

### Trust Assumptions
- **"Verified" badge** reflects what Zcash.me Directory reports for a matching username and testnet UA; it is not an independent cryptographic identity proof.
- **ZNS Registry** (`light.zcash.me/zns-testnet`) and **ZNS Mint** (`testnet.zcashnames.com`) are trusted for testnet name-to-address state; `registry.js` checks `status.synced === true` and verifies the expected `treasury_address`.

---

## Installation & Setup

### Option A: Windows x64 (Fastest — Prebuilt Zingo Binaries)
1. Install **Node.js 22 or 24** (with `npm`).
2. Clone or extract this repo into a short path (e.g. `C:\dev\zingo-pc`).
3. Run once (installs dependencies and verifies SHA-256 of official Zingo `3.1.1-210` Windows x64 native binaries):
   ```cmd
   setup-testnet.cmd
   ```
   *(For a step-by-step Russian guide, see [ZNS-START.md](ZNS-START.md).)*

### Option B: Linux / macOS (Build from Source)
Prerequisites: **Node.js >= 18** (recommended `22.18.0`), **Yarn**, **Rust (stable)**, **CMake**.
```bash
git clone https://github.com/salidinmuhamet-glitch/zingo.git
cd zingo
yarn setup
yarn build
```

---

## Running & Trying It Out

1. **Launch in Testnet mode:**
   - **Windows x64:** double-click `start-testnet.cmd` (or `npm run start:testnet`)
   - **Linux / macOS:**
     ```bash
     npm run start:testnet
     ```
2. **Create or open a Testnet (TAZ) wallet.** Need test coins? Use a Zcash testnet faucet (e.g. `https://fauzec.com/`).
3. **Walk through the three ZNS screens:**
   - **Send / Recipient profile:** look up a registered testnet name (e.g. `almatymeetup.zcash` or `zingosky73518.zcash`), test opt-in Zcash.me lookup, and confirm the pre-sign recheck.
   - **My name:** check availability, pick a dedicated Orchard address, preview `ZNS:claim:1y:...`, and toggle **Use as wallet name**.
   - **Petitions:** create/sign locally with `safeStorage`, or launch the optional shared testnet petition board:
     ```bash
     # Windows: start-board-testnet.cmd
     npm run start:board
     ```
4. **Optional live testnet registry smoke check** (omit `--directory` to avoid querying Zcash.me):
   ```bash
   node scripts/check-zns-testnet.js almatymeetup --directory
   ```

### Try Without Opening a Wallet (Judge Quick Checks)

Run any of these straight from the repo root in Node.js (zero wallet files, seeds, or keys needed):

```bash
# 1. Third-party standalone app using zns-kit outside Electron & Zingo:
npm run demo:standalone

# 2. Prevented mistaken/hijacked transfer demo (mid-flight address change + lookalike spoof):
npm run demo:hijack

# 3. Verify the real testnet petition receipts from the demo video offline:
npm run verify:demo

# Also re-check current name-to-address bindings against the live testnet registry:
npm run verify:demo -- --testnet
```

---

## Verification & Test Results

All checks run green on `main`:

| Check | Command | Latest Result |
|---|---|---|
| `zns-kit`, lookalike, bridge, board, receipts & examples | `npm run test:kit` | **34 / 34 passed** |
| ZNS UI & integration tests (Jest + RTL) | `npm run test:zns` | **7 / 7 suites · 214 / 214 passed** |
| Full desktop test suite (incl. `tokens.test.ts`) | `npm run test:desktop` | **180 / 180 suites · 2,194 / 2,194 passed** |
| Offline petition receipt verification | `npm run verify:demo` | **Passed** (2 valid receipts verified) |
| Electron main-process lint | `npm run lint:main` | **0 errors** |
| Production bundle build | `npm run script:build` | **Compiled successfully** |

```bash
npm run test:kit
npm run verify:demo
npm run test:zns
npm run test:desktop
npm run lint:main
npm run script:build
```

---

## Demo Videos (<= 3 min)

Two polished 1080p demos (bundled in the submission package — not committed to Git to keep cloning fast):
- **English (`Zingo-ZNS-demo-en.mp4`, 2:53, 13.61 MB):** English voiceover (ElevenLabs) + burned-in & toggleable English subtitles, `-16.1 LUFS` stereo.
- **Russian (`Zingo-ZNS-demo.mp4`, 2:52, 13.49 MB):** Russian voiceover (ElevenLabs) + burned-in English subtitles & toggleable EN/RU subtitle tracks, `-16.2 LUFS` stereo.

**What the demo covers:**
1. The Zcash address UX problem & redesigned Graphite + Mint `Manrope` interface (`UI Preview`).
2. **Pay by name (Live Testnet):** snapshot lookup (`zingosky73518.zcash`), `zingolib` validation & pre-sign recheck, opt-in Zcash.me lookup, no-match warning, and a real shielded transfer over **Nym** (`0.0001 TAZ`).
3. **Register a name (Live Testnet):** `synced === true` + treasury check, public-binding warning, confirmed Pine claim memo (`ZNS:claim:1y:zingopine73518:...`), Blocks `4 763 121` (Pine) & `4 763 127` (Sky), and **Use as wallet name**.
4. **Petitions (Live Testnet):** shielded-memo one-time challenge (max 5 tries, atomic delete), creating & signing as Pine and Sky, SQLite duplicate rejection, inspecting signed receipts (`safeStorage`, device revocation), and running `npm run verify:demo` offline.

---

## Team

- **Даулетбаев Нуржан (Team Lead)** — Name Resolution, Send Flow & Architecture (`resolveName`, send-screen autocomplete, pre-confirm address recheck, PR reviews)
- **Сали Дінмұхамет** — Registration, `zns-kit`, UI Redesign & Documentation (`zns-kit/` contract & tests, `isNameAvailable` / `registerName`, "My name" registration screen & wallet naming, `README.md`)
- **Марат Даниял** — Recipient Profiles & Petitions (`getProfile`, Zcash.me Directory integration, recipient profile card, local encrypted petitions & shared petition board `createPetition` / `signPetition` / `getSignatures`, QA)

---

## Limitations & Roadmap

### Current Limitations
- **Testnet Only:** All ZNS screens, resolution, and registration drafts are gated to `ServerChainNameEnum.testChainName` (`utest1...`). Mainnet is intentionally untouched.
- **Manual Quote Entry:** The 1-year ZNS Mint fee is entered manually from `https://testnet.zcashnames.com/`; protected/access-code names are not supported yet.
- **Clearnet HTTPS for ZNS APIs:** Registry and Zcash.me requests go over clearnet HTTPS (mitigated by full snapshot fetching for registry and explicit opt-in for Zcash.me).
- **Single-Operator Petition Board:** Default mode is encrypted local `safeStorage`; the optional shared board (`server/board.js`) runs as a single SQLite testnet operator using a pinned `ZNS_BOARD_KEY`.
- **AI Code Disclosure:** AI coding assistants were used to help scaffold tests, UI wiring, documentation, and demo narration; all code and outputs were reviewed and verified locally.

### Next Steps
- Local **30-day name renewal reminders** (the feature proposed inside our demo petition).
- **Automatic fee quotes** from ZNS Mint and support for access-code/protected names.
- Routing ZNS Registry and Zcash.me **HTTP requests through the Nym mixnet**.
- Federated multi-operator petition boards and eventual **mainnet** rollout.

---

*For Russian Windows instructions, see [ZNS-START.md](ZNS-START.md). For upstream Zingo PC details, LavaMoat/SES setup, and release notes, see [`zingolabs/zingo-pc`](https://github.com/zingolabs/zingo-pc).*
