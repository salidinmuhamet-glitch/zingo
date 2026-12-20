---
version: alpha
name: Zingo PC
description: >-
  The visual system for Zingo PC with Zcash Names. It uses mobile's role
  names with a graphite palette, mint accents, local fonts and keyboard focus.
# Values mirror src/theme/tokens.css; src/theme/tokens.test.ts fails when
# the two disagree. The desktop exceptions below describe the fork palette.
colors:
  # Surfaces
  bgCanvas: "#0B1014"
  bgSurface: "#141C21"
  bgChrome: "#10171C"
  bottomSheetBorder: "#28353C"
  borderFocus: "#41575F"
  borderSubtle: "#E4F5FF14"
  bgScrim: "#030A0FD6"
  # Text and neutrals
  fgDefault: "#F0F6F5"
  fgMuted: "#A1B2B9"
  fgOptionIcon: "#BDCFD5"
  borderMuted: "#59717C"
  bgMuted: "#A1B2B9"
  bgMutedSubtle: "#A1B2B91A"
  # Accent (the one green)
  fgAccent: "#89E6BB"
  borderAccent: "#75D3A9"
  bgAccent: "#86E5B9"
  bgAccentSubtle: "#70DDA51C"
  fgOnAccent: "#0A211B"
  fgAccentDisabled: "#80AA9A"
  borderAccentDisabled: "#2D5046"
  bgAccentDisabled: "#234238"
  # Status
  fgSyncing: "#B9DFA3"
  borderSyncing: "#B9DFA3"
  fgScanPending: "#99CA86"
  fgWarning: "#F5BE74"
  borderWarning: "#624B2F"
  bgWarning: "#292319"
  bgWarningSubtle: "#F5BE741A"
  fgDanger: "#FF9297"
  borderDanger: "#EA747D"
  bgDanger: "#FF9297"
  bgDangerSubtle: "#FF92971A"
  # Special roles
  fgViewOnly: "#8FB4E6"
  bgViewOnlySubtle: "#8FB4E61F"
  bgNym: "#07FF94"
  fgNym: "#07FF94"
  bgNymSubtle: "#07FF941F"
  bgSwitchNym: "#14E76F"
  bgSwitchNymDeep: "#049959"
  # Switch
  bgSwitchOff: "#7E7E7E"
  bgSwitchOnDeep: "#177456"
  fgSwitchThumb: "#FFFFFF"
  # Price moves
  fgPriceUp: "#3CC52A"
  fgPriceDown: "#F2878A"
  # Pools
  fgOrchard: "#4E8E96"
  borderOrchard: "#2E5E66"
  bgOrchard: "#0B1D26"
  fgSapling: "#8DBF7A"
  borderSapling: "#314533"
  bgSapling: "#141D1C"
  fgIronwood: "#E4C28F"
  borderIronwood: "#5A4630"
  bgIronwood: "#241A12"
  fgTransparent: "#E6C46A"
  bgTransparent: "#E6C46A1F"
  # Brand and fixed colours
  bgSproutPot: "#5A3A1E"
  fgSwapKitMark: "#FFFFFF"
  fgQrInk: "#060B12"
  bgQrPaper: "#FFFFFF"
  # Categories (contact avatars, chart series)
  fgCategory1: "#149D05"
  bgCategory1: "#149D051F"
  fgCategory2: "#8FB4E6"
  bgCategory2: "#8FB4E61F"
  fgCategory3: "#E6C46A"
  bgCategory3: "#E6C46A1F"
  fgCategory4: "#F07A86"
  bgCategory4: "#F07A861F"
  fgCategory5: "#B79CF2"
  bgCategory5: "#B79CF21F"
fonts:
  sans: "\"Manrope\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, system-ui, sans-serif"
  mono: "\"SF Mono\", ui-monospace, Menlo, Consolas, monospace"
typography:
  2xs: { fontSize: "11px", lineHeight: "16px" }
  xs: { fontSize: "12px", lineHeight: "16px" }
  sm: { fontSize: "13px", lineHeight: "18px" }
  body: { fontSize: "14px", lineHeight: "20px" }
  md: { fontSize: "16px", lineHeight: "22px" }
  lg: { fontSize: "18px", lineHeight: "24px" }
  xl: { fontSize: "22px", lineHeight: "28px" }
  2xl: { fontSize: "28px", lineHeight: "34px" }
  hero: { fontSize: "36px", lineHeight: "40px" }
weights:
  regular: "400"
  medium: "500"
  semibold: "600"
  bold: "700"
spacing:
  4: "4px"
  8: "8px"
  12: "12px"
  16: "16px"
  20: "20px"
  24: "24px"
  32: "32px"
  48: "48px"
rounded:
  xs: "4px"
  sm: "10px"
  md: "12px"
  lg: "18px"
  pill: "999px"
sizes:
  controlHeight: "42px"
  controlHeightSm: "32px"
  contentMax: "1120px"
  sidebarWidth: "260px"
  walletPanelWidth: "360px"
  sidebarRailWidth: "68px"
  canvasPadY: "20px"
  canvasPadX: "24px"
  iconSm: "14px"
  iconMd: "16px"
  iconLg: "20px"
  iconStroke: "1.85"
  modalWidth: "480px"
  drawerWidth: "400px"
  summaryWidth: "306px"
  addressListWidth: "322px"
  addressListHeight: "262px"
  qrColumnWidth: "188px"
  routesWidth: "338px"
  contactFormWidth: "334px"
  settingsNavWidth: "210px"
  insightDonutWidth: "340px"
  fullScreenCardWidth: "440px"
  fullScreenWideWidth: "504px"
  modalWideWidth: "580px"
  modalSetupWidth: "920px"
  serverListHeight: "140px"
  serverModalListHeight: "260px"
  contactPickerHeight: "320px"
  scanPreviewHeight: "320px"
  mixnetDetailsHeight: "420px"
  syncAllListHeight: "260px"
  modalLargeWidth: "580px"
  migrationPoolSize: "96px"
  migrationDoneSize: "72px"
  migrationStateSize: "54px"
  migrationNoteSize: "52px"
  migrationPhaseHeight: "76px"
  migrationListHeight: "260px"
  seedTileSize: "36px"
  seedSlotFieldHeight: "58px"
  seedDoneSize: "72px"
  avatarMediumSize: "36px"
  insightBarHeight: "5px"
  tooltipWidth: "280px"
  progressHeight: "6px"
  shadowOverlay: "0 24px 72px #03080C80"
motion:
  durationInstant: "120ms"
  durationFast: "140ms"
  durationBase: "200ms"
  durationDrawer: "220ms"
  durationExpand: "240ms"
  durationMedium: "260ms"
  easeEmphasized: "cubic-bezier(0.2, 0, 0, 1)"
  easeStandard: "cubic-bezier(0.4, 0, 0.2, 1)"
  easeOut: "cubic-bezier(0.22, 1, 0.36, 1)"
  easeIn: "cubic-bezier(0.4, 0, 1, 1)"
  easeLinear: "linear"
focus:
  ring: "#89E6BB"
  ringWidth: "2px"
  ringOffset: "2px"
---

## Overview

The desktop fork uses dark graphite surfaces with mint for selection,
primary actions and success. The window defaults to 1350 × 700 and
supports a minimum of 1150 × 600. Use a mouse or keyboard.

The redesign changes how the app looks, not what it does. Every feature of
a screen stays when the screen is redesigned.

## How the system governs the UI

`src/theme/tokens.css`, the shared components and this file govern every UI
change, as zingo-adrs record 0023 sets for zingo-mobile.

1. A prototype gives the layout, the content and the flow. Each of its
   values maps to the nearest token, type size or component.
2. Use mobile's semantic roles with the local desktop palette.
3. A value or a variant the system lacks goes into `tokens.css`, or into the
   shared component as a variant, before a screen uses it. This file changes
   in the same commit.
4. Departures from the system are listed under Exceptions, each one approved
   by the designer.

## Colors

Names are mobile's roles in kebab case: `bgCanvas` is `--bg-canvas`.

- **Surfaces.** `bg-canvas` is the window; `bg-surface` holds cards, panels
  and modals; `bottom-sheet-border` is the edge of a card;
  `border-subtle` is the hairline between rows inside a card; `bg-scrim`
  dims the window behind a modal.
- **Text.** `fg-default` for text people read, `fg-muted` for labels,
  captions and secondary text. `fg-muted` passes WCAG AA (4.5:1) on every
  dark background.
- **Accent.** The one green: the main action, success, selection. Text on a
  filled accent, danger or Nym button is `fg-on-accent`.
- **Status.** `fg-syncing` while scanning, `fg-warning` for pending and
  attention, `fg-danger` for errors and destructive actions only.
- **Nym.** `bg-nym` / `fg-nym` say that something travels over the Nym
  mixnet, and nothing else. See the `nym` button below.
- **Pools.** Orchard, Sapling, Ironwood and Transparent each keep their own
  `fg-`, `border-` and `bg-` set wherever a pool is named.
- **Categories.** `fg-category-1` to `5` colour contact avatars and chart
  series. A contact keeps its category for life.
- **Fixed colours.** A QR code is `fg-qr-ink` on `bg-qr-paper`, whatever the
  theme.

## Typography

Use local Manrope (`--font-sans`) for text and system monospace (`--font-mono`) for
addresses, transaction ids and keys. Every figure uses
`font-variant-numeric: tabular-nums`.

Nine sizes, each with its line height (`--text-*`, `--leading-*`):

| Token | Size | Use |
| --- | --- | --- |
| `hero` | 36 | The total balance |
| `2xl` | 28 | The amount in a modal's hero |
| `xl` | 22 | A view's title |
| `lg` | 18 | A section heading |
| `md` | 16 | A card's title, a progress title |
| `body` | 14 | Body text and buttons: the default |
| `sm` | 13 | Row titles and inputs |
| `xs` | 12 | Captions, metadata, tables |
| `2xs` | 11 | Tags, badges, monospace ids |

Use 400 for text, 500 for navigation, 600 for labels and 700 for headings.

## Layout

- Spacing uses `--space-4` to `--space-32`, mobile's scale, plus
  `--space-48` between desktop sections. A value between steps maps to the
  nearest one.
- The canvas has `--canvas-pad-y` × `--canvas-pad-x` around its content,
  and content stops at `--content-max`.
- Controls (buttons, fields, selects) are `--control-height` tall; small
  buttons and icon buttons are `--control-height-sm`.
- Entry and name search actions span their field. Toolbar buttons fit their text.

### App frame

The sidebar (`--sidebar-width`, `--bg-chrome`) holds, top to bottom: the
brand and the fold button, the wallet switcher, the screen links, and the
status block (server, Nym). The switcher's wallet list floats `--wallet-panel-width`
wide over the sidebar's edge and the screen beside it. Folded it is `--sidebar-rail-width` and
shows icons only; every name moves to the tooltip and the accessible name.
The main column holds the background-sync strip over the screen, and only
the screen scrolls.

- The active link carries an accent bar at its left edge and an accent icon.
- A status button is neutral, `warn` (amber) or `err` (red); the dot carries
  the colour and the button's frame repeats it.

## Shapes

- `--radius-xs` (4): checkboxes.
- `--radius-sm` (10): tags, icon tiles, small fields, menu items.
- `--radius-md` (12) rounds buttons, fields, rows, banners and inner cards.
- `--radius-lg` (18): cards and modals. Desktop only; mobile's sheets use
  their own 28.
- `--radius-pill` rounds chips, avatars and toggles.

## Icons

Lucide, through `lucide-react`, drawn by `src/components/ui/Icon.tsx` with a
stroke of `--icon-stroke` (1.85) at every size. Redesigned screens use the
token sizes `sm` (14), `md` (16) and `token-lg` (20). An icon with a `title`
is named for screen readers and shows it as a tooltip; without one it is
decorative.

## Components

### Button hierarchy

- `primary`: the main action. One per view or modal footer.
- `secondary`: a real alternative, one per group, never stacked.
- `quiet`: Back, Cancel, Close, Not now, Skip.
- `text`: an inline link that moves forward. Never Back or Cancel.
- `danger` / `dangerText`: destructive actions only.
- `nym`: only on an action that travels over Nym, and only while Nym is on
  for the session: Send, Shield, the Orchard migration and the swap deposit
  when selling ZEC. With Nym off the same action is `primary`. While Nym
  connects or retries it stays `nym`, disabled, with the route under it.
  Turning Nym on, swap quotes and buying ZEC are never `nym`.

`src/components/ui/Button.tsx` draws them all, at `regular` or `small`
(banners, rows, toolbars), with an optional leading icon and a `busy`
state that shows a spinner and waits. A filled button that is disabled
turns `bg-accent-disabled`. `IconButton` is the round, borderless button
with one icon; its `label` is required and shows as its tooltip.

### Fields

`TextField`, `TextArea` and `Select` share one frame: a label above (with
an optional aside on its right, such as a link or a count), the control,
and a help line below. The control sits on `bg-canvas` with a
`radius-md` edge, `--control-height` tall.

- The field edge uses `border-focus` at rest. Focus adds a mint border and
  a subtle outer ring. Invalid fields use the danger border and ring.
- `mono` sets addresses, keys and ids in `--font-mono`.
- `trailing` puts up to three `IconButton`s inside the field, on its right
  (paste, scan, contacts).
- `Select` is the system's own select, drawn as a field.

`Checkbox` and `Radio` carry their label, and the whole line toggles them.
`Switch` is an on/off setting: `accent` for settings, `nym` for the
session's Nym switch only.

### Surfaces and status

- `Card` is a panel on `bg-surface` with a `radius-lg` edge; `Inset` is a
  block inside it on `bg-canvas` (detail rows, a memo, an amount).
- `ListRow` is one line of a list: leading mark, title and subtitle,
  trailing column. With an action it is a button that highlights on hover.
- `Badge` (square corners) says what a thing is: Fully shielded, Contact,
  ZNS. `StatusPill` (round) says a state that changes: Confirmed, Pending,
  Failed. Both take a tone: accent, warning, danger, muted, nym, viewOnly,
  transparent, contact (category 2) or zns (mint with a thin border).
- `AlertBanner` is a notice inside a view. `warning` sits on `bg-warning`,
  `danger` on `bg-danger-subtle` and is announced as an alert, `info` on
  `bg-muted-subtle`.
- `EmptyState` is what a list shows with nothing in it. `Skeleton` holds
  the place of loading content.
- `Avatar` is a round mark, 32, 36 (`--avatar-medium-size`, a ranked
  list's rows) or 48: contacts take their category colour and their first
  letter, transactions a neutral icon, or danger when failed, network fees
  warning, with an optional corner mark (the other asset of a swap). A mark
  that is not a letter (`#`, `+3`) goes in as its text.
- `Chip` is a pill that picks one of a few presets, each its own button:
  a chart's range. The one on is accent.

### Overlays and progress

- `Modal` is a dialog in the middle of the window, `--modal-width` wide;
  `Drawer` slides in from the right, `--drawer-width` wide. Both sit on
  `bg-surface` over `bg-scrim`, cast `--shadow-overlay`, are named by
  their title (a state that heads itself, as the send progress, goes
  without one and names the dialog by `label`), close from an X, Escape or the scrim, and take a footer:
  quiet Cancel first, the main action last. While an action runs they are
  not `dismissible`: no X, no Escape.
- `InfoTip` is an info button whose explanation shows while it is hovered
  or focused, up to `--tooltip-width`. A plain hint on a control uses its
  `title`.
- `ProgressBar` (`--progress-height`) shows a share: `syncing` while it
  scans, `accent` when done. `ProgressRing` is the round one at 16, 20 or
  32, and spins when the value is unknown.
- `StepIndicator` lists the steps of a running action, such as the send
  progress: done, now, to do or failed.

### Inventory

Shared components in `src/components/ui` include BrandMark, FullScreen, Icon, Button, IconButton,
TextField, TextArea, Select, Checkbox, Radio, Switch, Card, Inset, ListRow,
Badge, StatusPill, AlertBanner, EmptyState, Skeleton, Avatar, Chip, Screen, Segmented,
DetailList, DetailRow, Modal,
Drawer, InfoTip, ProgressBar, ProgressRing and StepIndicator. A screen uses
these; a piece the list lacks lands here first.

## Motion

Durations and curves are mobile's `motion.ts`, plus three desktop-only
durations:

- `--duration-instant` (120): hover, focus and icon state.
- `--duration-fast` (140): tooltips, toasts, switches.
- `--duration-base` (200): modals in and out.
- `--duration-drawer` (220): side drawers.
- `--duration-expand` (240): expanding sections.
- `--duration-medium` (260): larger moves inside a view.
- Curves: `--ease-emphasized` for state and layout, `--ease-out` for
  surfaces coming in, `--ease-in` for surfaces leaving, `--ease-standard`
  for small moves, `--ease-linear` for spinners and countdowns.

Every transition uses these tokens. With `prefers-reduced-motion`, motion
drops to a cut.

## Keyboard

Every control shows `--focus-ring` when it has keyboard focus
(`:focus-visible`). Mouse clicks show no ring.

`Ctrl+Shift+B` (`⌘⇧B`) folds and unfolds the sidebar, for the session only.
`Ctrl+B` stays Background Sync.

## Language

The UI ships in English (default), Spanish, Portuguese, Russian and
Turkish through i18n-js, as zingo-mobile does. `src/i18n/I18nProvider.tsx`
picks the saved language, else the first system language the app speaks,
else English; `useI18n()` from `src/i18n/i18n.tsx` gives `t`, `language` and
`setLanguage`. Tests render with `StaticI18n` (English, nothing saved).

- Strings live in `src/i18n/translations/<lang>.json` under mobile's keys. A
  string mobile already has keeps its key and takes mobile's text in all
  five languages; only strings mobile lacks are written here.
- A key missing in a language shows the English text.
- Each screen pull request moves its strings into these files.

## Exceptions

This desktop fork keeps the mobile status roles, network branding and QR
colours. The other surfaces and text use the local palette above.

- Entry pairs a left-aligned action column with an illustrated valley.
  The art drops away below 821 px. Keep titles between 30 and 42 px.
- Wallet setup and the single ZNS recipient review use a two-column dialog
  with a scrollable body. Its header and footer remain accessible.
- The name preview uses local text only. A lookup result replaces the art.
  Show the complete address and public memo, wrapping long identifiers.
  Use the lighthouse for recipient search and the valley for registration.
- Petitions place the editor beside the list, with ownership verification
  next to the name field. At narrow widths the list follows the form.
- Local fonts and illustrations require no renderer requests to other hosts.

## Known gaps

The app frame, the Dashboard, Send, Receive, History, Swap (form, review, deposit, detail and asset picker), Messages, the Address Book, Settings, the Dashboard's extras (discreet mode, Customize, quick panels), Financial Insight, the start and lock screens, Add wallet with its settings and delete dialogs, Pay URI, and Sync all with its banner, the Orchard → Ironwood migration, and the seed backup with its seed dialog are done. Send's summary sits
in a column `--summary-width` wide beside the recipients; Receive's address list in one
`--address-list-width` wide, at most `--address-list-height` tall, beside the open address,
whose QR takes `--qr-column-width`; Swap's routes in one `--routes-width` wide beside the
swap; the Address Book's form in one `--contact-form-width` wide beside the list; Settings' tabs in a column `--settings-nav-width` wide beside the open tab; Insight's donut card in one `--insight-donut-width` wide beside the recipients, under the activity chart, each recipient's share a bar `--insight-bar-height` tall; the entry column uses `--full-screen-card-width`, `--full-screen-wide-width` for a fatal error; Add wallet is a `--modal-setup-width` modal whose server list scrolls past `--server-list-height`; the Server panel's list scrolls past `--server-modal-list-height`; the contact picker's contacts past `--contact-picker-height`; the QR scanner's camera preview is at most `--scan-preview-height` tall; the Nym technical details scroll past `--mixnet-details-height`; Sync all's wallet list scrolls past `--sync-all-list-height`; the migration is a `--modal-large-width` modal whose pools are `--migration-pool-size` tiles, its phase art `--migration-note-size` notes in rows `--migration-phase-height` tall, its state marks `--migration-state-size` (`--migration-done-size` when done), and its batch list scrolls past `--migration-list-height`; the seed backup lists its facts beside `--seed-tile-size` tiles, takes each word in a `--seed-slot-field-height` field and ends on a `--seed-done-size` mark. Strings shared with screens not
yet redesigned stay in English until those land: the swap status
(`swapRowLabel`), the slippage descriptions, the hash and tracker labels, the fee types, the shield reason,
the send route (`describeSendRoute`) and what `src/swap` writes itself (quote errors,
providers' reasons, the rate-limit countdown). Every screen keeps its current styles (`Global.css`
variables, now pointing at the tokens; English-only text; icons at relative
sizes `base`, `lg`, `2x`, `3x`; no canvas padding) until its redesign lands. Each redesign pull request moves its screen onto the
tokens and removes it from this list. The native menu stays in English for
now.

## Changing the system

Change the token in `src/theme/tokens.css` and the front matter of this
file in the same commit. The test
`src/theme/tokens.test.ts` compares both.
