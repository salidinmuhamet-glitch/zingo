# Zingo PC × ZNS (`zns-kit`) — Zcash Build Weekend

> **Human-readable `.zcash` / `.zec` names, in-app registration, and verifiable petitions inside Zingo PC — privately, without touching mainnet.**

![Network: Zcash Testnet (TAZ)](https://img.shields.io/badge/Network-Zcash%20Testnet%20(TAZ)-89E6BB?style=flat-square&labelColor=10171C)
![zns-kit tests: 34/34 passing](https://img.shields.io/badge/zns--kit%20tests-34%2F34%20passing-89E6BB?style=flat-square&labelColor=10171C)
![ZNS UI tests: 214/214 passing](https://img.shields.io/badge/ZNS%20UI%20tests-214%2F214%20passing-89E6BB?style=flat-square&labelColor=10171C)
![Desktop suite: 2194 passing](https://img.shields.io/badge/desktop%20suite-2%2C194%20passing-89E6BB?style=flat-square&labelColor=10171C)
![Languages: EN RU ES PT TR](https://img.shields.io/badge/languages-EN%20%7C%20RU%20%7C%20ES%20%7C%20PT%20%7C%20TR-8FB4E6?style=flat-square&labelColor=10171C)
![License: MIT](https://img.shields.io/badge/license-MIT-A1B2B9?style=flat-square&labelColor=10171C)

> **Tracks:** Identity, Access & Communication & Challenge — **Integrating Zcash Names into Zingo**  
> **Base:** Fork of [`zingolabs/zingo-pc`](https://github.com/zingolabs/zingo-pc) (`3.1.1-210`, commit `f41bb77c`)  
> **Quick Links:** [Windows Guide (RU)](ZNS-START.md) · [Module Contract (`zns-kit/index.d.ts`)](zns-kit/index.d.ts) · [Design System (`DESIGN.md`)](DESIGN.md)

---

## 1. Team

- Name: **Даулетбаев Нуржан**
  - Role: Team Lead — Name Resolution, Send Flow & Architecture (`resolveName`, send-screen autocomplete, pre-confirm address recheck, PR reviews)
- Name: **Сали Дінмұхамет**
  - Role: Registration, `zns-kit`, UI Redesign & Documentation (`zns-kit/` contract & tests, `isNameAvailable` / `registerName`, "My name" registration screen & wallet naming, `README.md`)
- Name: **Марат Даниял**
  - Role: Recipient Profiles & Petitions (`getProfile`, Zcash.me Directory integration, recipient profile card, local encrypted petitions & shared petition board `createPetition` / `signPetition` / `getSignatures`, QA)

---

## 2. Project Description

- **What problem does your project solve?**  
  Unified Addresses in Zcash are **100+ characters long** (`utest1...`), impossible to memorize, easy to mistype, and give the sender no visual context about the recipient. Most naive "name lookup" integrations send every typed name straight to a central API — leaking **who you are about to pay** and weakening Zcash's privacy. Lookalike names (`a1matymeetup` vs `almatymeetup`) also create spoofing risks.
- **Who is it for?**  
  Zcash wallet users (on testnet) who want human-readable `.zcash` / `.zec` payments with anti-spoofing protection and opt-in profile verification, and Zcash developers who want a clean, reusable ZNS SDK (`zns-kit/`).
- **How does it work?**  
  All ZNS logic is isolated in [`zns-kit/`](zns-kit/index.js) behind a 7-method TypeScript contract ([`zns-kit/index.d.ts`](zns-kit/index.d.ts)) plus an offline `findLookalikes` helper, wired into `zingo-pc` via Electron IPC ([`public/znsBridge.js`](public/znsBridge.js)):
  1. **Private Name Resolution, Lookalike Guard & Pre-Confirm Recheck:** Downloads a full paginated snapshot from the ZNS testnet registry so the server never sees individual recipient queries, runs local visual-confusable / 1-edit typo checks ([`zns-kit/lookalike.js`](zns-kit/lookalike.js)), validates `utest1...` via `zingolib`, and re-checks the binding immediately before sending.
  2. **Opt-in Recipient Profiles (Zcash.me):** Triggered only on explicit user click; enforces exact username + testnet UA match, `redirect: "error"`, `credentials: "omit"`, and renders social links as plain text only.
  3. **In-App Name Registration (ZNS Mint on Testnet):** Checks `status.synced === true` and exact `treasury_address`, drafts `ZNS:claim:1y:<name>:<address>`, includes a **Use as wallet name** toggle, and stages the claim in Send (never auto-sent).
  4. **Name-Holder Petitions & Offline-Verifiable Proofs:** Encrypted local storage via Electron `safeStorage` (no plaintext fallback), plus an optional shared testnet petition board (`server/board.js`) using one-time shielded-memo challenges (max 5 attempts, atomic delete) and separate Ed25519 device keys.

---

## 3. Zcash Integration

- **How does your project use or contribute to Zcash?**  
  Integrates Zcash Names (ZNS) and Zcash.me recipient verification into `zingo-pc` on testnet, contributes the standalone `zns-kit/` library with 34 unit/integration tests, and adds local anti-spoofing protection plus offline-verifiable name-holder petition receipts.
- **Which Zcash tools, libraries or protocols does it use?**  
  - `zingo-pc` & `zingolib` (`native.node`) — Orchard shielded testnet transactions (`TAZ`), native Unified Address validation, and wallet ownership verification
  - **Nym Mixnet** — `nym-proxy` transport for Zingo wallet sync and shielded transfers
  - **ZNS Testnet JSON-RPC Registry** (`https://light.zcash.me/zns-testnet`) & **ZNS Mint** (`https://testnet.zcashnames.com/`)
  - **Zcash.me Directory API** (`https://zcash.me/api/lookup/<name>`)
  - **Electron `safeStorage`** & **Ed25519** device keys for petition receipts
- **What information remains private, if applicable?**  
  - Seed phrases, viewing keys, and wallet private keys never leave `zingolib` / Electron main process.
  - Shielded TAZ transfers and registration claim memos (`ZNS:claim:1y:...`) use the Orchard shielded pool.
  - ZNS Registry lookups fetch a full paginated `resolve` snapshot instead of querying individual recipient names; lookalike detection runs 100% locally.
  - Local petitions never leave the device and are encrypted via `safeStorage` (refusing plaintext fallback).
- **Who can access this information, if applicable?**  
  - **ZNS Registry operator** (`light.zcash.me`) sees your IP and timing when fetching the full testnet snapshot (not which recipient you are paying or your wallet UAs).
  - **Zcash.me server** sees your IP and the queried `<name>` **only** when you explicitly click "Look up profile" or "Check on Zcash.me".
  - **ZNS Mint & public ZNS registry** see the public name-to-address binding once you broadcast a registration transaction.
  - **Optional Petition Board operator** (`server/board.js`) sees published petitions and Ed25519-signed receipts (never wallet keys or seeds).

---

## 4. Installation

- **Prerequisites:**
  - **Windows x64:** Node.js 22 or 24 (with `npm`)
  - **Linux / macOS:** Node.js >= 18 (recommended `22.18.0`), Yarn, Rust (stable), CMake
- **Dependencies:**  
  Managed via `package.json` and `yarn.lock` (Electron, React, TypeScript, `zcashname-sdk`, `@noble/hashes`, and `zingolib` native binaries).
- **Installation steps:**
  - **Windows x64 (Fastest — Prebuilt Zingo Binaries):**
    ```cmd
    .\setup-testnet.cmd
    ```
    *(For a step-by-step Russian guide, see [ZNS-START.md](ZNS-START.md).)*
  - **Linux / macOS (Build from Source):**
    ```bash
    git clone https://github.com/salidinmuhamet-glitch/zingo.git
    cd zingo
    yarn setup
    yarn build
    ```

---

## 5. Running the Project

- **Configuration requirements:**  
  Testnet (`TAZ`) wallet; no API keys or secrets required. Testnet funds can be requested from `https://fauzec.com/`.
- **Commands to run the project:**
  - **Windows x64:**
    ```cmd
    .\start-testnet.cmd
    ```
  - **Cross-platform:**
    ```bash
    npm run start:testnet
    ```
  - **Optional shared testnet petition board:**
    ```bash
    npm run start:board
    ```
  - **Judge quick checks (without opening a wallet):**
    ```bash
    npm run demo:standalone
    npm run demo:hijack
    npm run verify:demo
    ```

---

## 6. Testing

- **Steps to test the project:**
  ```bash
  npm run test:kit
  npm run verify:demo
  npm run test:zns
  npm run test:desktop
  npm run lint:main
  npm run script:build
  ```
- **Expected results:**  
  - `npm run test:kit` — **34 / 34 passed** (`zns-kit`, lookalike, bridge, board, receipts & examples)
  - `npm run verify:demo` — **Passed** (offline verification of 2 demo petition receipts)
  - `npm run test:zns` — **7 / 7 suites · 214 / 214 passed** (ZNS UI & integration tests)
  - `npm run test:desktop` — **180 / 180 suites · 2,194 / 2,194 passed**
  - `npm run lint:main` — **0 errors**
  - `npm run script:build` — **Compiled successfully**

---

## 7. Project Limitations

- **Incomplete features:**
  - **Testnet only:** All ZNS screens, resolution, and registration drafts are gated to `ServerChainNameEnum.testChainName` (`utest1...`). Mainnet is intentionally untouched.
  - **Manual quote entry:** The 1-year ZNS Mint fee is entered manually from `https://testnet.zcashnames.com/`; protected/access-code names are not supported yet.
  - **Single-operator petition board:** Default mode is encrypted local `safeStorage`; the optional shared board (`server/board.js`) runs as a single SQLite testnet operator using a pinned `ZNS_BOARD_KEY`.
- **Known issues:**
  - **Clearnet HTTPS for ZNS APIs:** Registry and Zcash.me requests go over clearnet HTTPS (mitigated by full snapshot fetching for registry and explicit opt-in for Zcash.me).
  - **Windows Jest path issue:** On Windows paths containing a dot (e.g. `.gemini`), `react-scripts` Jest `testMatch` requires `--testMatch="**/src/**/ZnsScreen.test.tsx"` to locate test files.
  - **AI code disclosure:** AI coding assistants were used to help scaffold tests, UI wiring, documentation, and demo narration; all code and outputs were reviewed and verified locally.
