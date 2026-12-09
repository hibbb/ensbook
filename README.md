# ENSBook (eb)

> **Your private, efficient, and intelligent ENS portfolio manager.**

<p align="center">
  <img src="./public/logo-glasses-with-title-870-500.png" alt="ENSBook Logo" width="300">
</p>

<p align="center">
  <a href="./README.md"><strong>English</strong></a> | <a href="./README.zh.md">简体中文</a>
</p>

<p align="center">
  <a href="https://reactjs.org/">
    <img src="https://img.shields.io/badge/React-18-blue?style=flat-square&logo=react" alt="React">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript" alt="TypeScript">
  </a>
  <a href="https://vitejs.dev/">
    <img src="https://img.shields.io/badge/Vite-Fast-yellow?style=flat-square&logo=vite" alt="Vite">
  </a>
</p>

---

## 📖 Introduction

**ENSBook** is a **Local-First** tool for observing and organizing second-level `.eth` names on Ethereum mainnet.

ENSBook reads Ethereum mainnet contracts and The Graph indexes to observe ENSv1 and ENSv2 names. Watchlists, notes, levels and view preferences stay in browser local storage. Registration and renewal links open the selected name in the official ENS App.
Wallet connection is handled there. Configure addresses to observe in Mine.

## ✨ Key Features

### ⚡ **High-Performance Search**

- **Batch Text Input**: Paste multiple names, addresses and owner queries separated by spaces or commas.
- **Smart Classification**: Automatically identifies and categorizes standard domains, Ethereum addresses, and specific holder queries (`@example.eth`).

| Input                       | Result                                          |
| --------------------------- | ----------------------------------------------- |
| `alice` or `alice.eth`      | Query that name.                                |
| A complete Ethereum address | Discover names held by that address.            |
| `@alice.eth`                | Discover names held by the holder of alice.eth. |

### 🔍 **Intelligent Table Views**

- **Multi-Dimensional Filtering**: Drill down into your data by **Status** (Available, Grace, Premium), **Length**, **Protocol Version**, **Ownership**, or **Memo** presence.
- **Sorting**: Sort by expiry date, registration date, name, length, owner or level. Missing dates sort after known dates.
- **Context Awareness**: View states (filters & sorting) are saved independently for each collection, remembering exactly how you left them.

### ☯️ **Dual-Mode Workflow**

ENSBook designs two complementary workspaces for different user needs:

- **Home (The Scratchpad)**: A free-form area for **temporary, high-frequency operations**. Paste text, filter, set reminders, and clear. Perfect for quick tasks and bulk processing.
- **Mine (The Portfolio)**: Configure explicit names, wallet addresses and `@name.eth` owner queries in Settings → My Collection. The saved rules define which names are loaded, with independent filters and sorting.

### 🔒 **Data Sovereignty & Backup**

- **Local Storage**: Watchlists, private memos, levels and view preferences stay in your browser's `localStorage`. Public name and address queries are sent to the configured RPC, indexing and market providers.
- **Full Portability**: Supports one-click export to standard JSON files with flexible **"Merge"** and **"Overwrite"** import strategies, for moving your saved configuration between browsers or devices. Export a backup before clearing browser data.

### ENSv1 and ENSv2

- Current owners, expiry dates and registration eligibility come from RPC reads at a single block. The Graph supplements historical dates, address/owner discovery and verified unwrapped V1 holders during grace.
- Filter by V1, V2 or unknown version. V2 names carry a `v2` marker. Bulk deletion by version applies to matching rows with current query results in the filtered list, excluding pending and stale records.
- The owner column displays the name holder, including the actual holder of a wrapped name. During grace it shows the confirmed holder at expiry, with a renewal notice in the tooltip. Unwrapped V1 holders require matching expiry dates and an error-free index that has reached expiry without passing the RPC snapshot block; otherwise a placeholder is shown.
- V1 and V2 lifecycle calculations use their respective grace periods. Registration eligibility is checked separately from historical lifecycle information.

| Status    | Meaning                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| Active    | The name is within its registration term.                                                                   |
| Grace     | The name has expired and is within its renewal grace period.                                                |
| Premium   | The grace period has ended and the temporary premium period is running.                                     |
| Released  | Historical data confirms a previous registration has passed its grace and premium periods.                  |
| Available | Current queries confirm registration is possible; historical registration data may be absent or incomplete. |
| Unknown   | The available data is insufficient to determine the lifecycle reliably.                                     |

An unavailable history service may cause a previously released name to display as Available.
Unknown status does not imply that a name can be registered.
Temporary premiums display a local USD estimate and the remaining cooldown time, without an ETH exchange-rate request. This estimate excludes base registration and network fees; the official ENS App provides the final quote.

### Official Registration, Renewal and Reminders

The Action column opens the selected name directly in the official ENS App:

| Action          | Official route                                |
| --------------- | --------------------------------------------- |
| Register        | `https://app.ens.domains/register/{name}.eth` |
| Renew a V1 name | `https://app.ens.domains/renew-v1/{name}.eth` |
| Renew a V2 name | `https://app.ens.domains/renew/{name}.eth`    |

If a renewable name's protocol version is unknown, its link opens the official name details page.
Use the Info column to open ENS App or ENS Explorer, or hover over the name to copy it. ENSBook provides no wallet connection or transaction signing.
Reminders use the registration expiry or, during grace, the renewal deadline. Selected advance notifications are included in the ICS file. Google Calendar notifications can be set in the event editor.

### Market and Lookup Links

- Market quotes cover supported V1 assets, with explicit contract addresses for Registrar and NameWrapper requests.
- V2 names provide NFT lookup links using the registry's current token ID. V2 market quotes are currently unavailable.
- Missing market data displays as a placeholder. A failed market request leaves name information usable.

### 💎 **Curated Collections**

- **Built-in Access**: Comes pre-loaded with iconic ENS communities like the **999 Club** and **BIP39 Club**.
- **Instant Insight**: Instantly monitor the registration status, expiration timeline, and ownership distribution of these foundational assets without manual configuration.

### 🌍 **Native Internationalization**

- **Dual Language Support**: Built-in support for **English** and **Simplified Chinese**, respecting user habits in the Web3 community.
- **Persistent Settings**: Language preferences are saved locally and automatically applied upon return.

## 🛠️ Tech Stack

- **Core**: React 18, TypeScript, Vite
- **Web3**: Viem
- **Data**: Ethereum RPC, The Graph (GraphQL)
- **State**: TanStack Query (React Query), Custom Local Store
- **i18n**: i18next, react-i18next
- **Styling**: Tailwind CSS, FontAwesome

## Development

Use Node.js 22 or later and pnpm.

```sh
pnpm install
pnpm dev
```

Configure these values in a Vite environment file such as `.env.local`:

| Variable                | Purpose                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------- |
| `VITE_ALCHEMY_API_KEY`  | Ethereum mainnet RPC for current name state, resolution and price reads.            |
| `VITE_SUBGRAPH_API_KEY` | ENS subgraph history and address/owner discovery. Optional for direct name queries. |
| `VITE_OPENSEA_API_KEY`  | Optional V1/V2 market quotes.                                                       |

Frontend keys are visible to the browser. Apply provider restrictions for the deployment origin.
The ENS subgraph deployment is configured in `src/config/env.ts`.

Run `pnpm lint` for static checks and `pnpm build` to create the production bundle in `dist/`.
Use `pnpm preview` to inspect that bundle locally. Read-only ABIs are maintained in `src/abis/index.ts`.

## Data Availability

- Direct name queries require RPC. Failed background refreshes retain the last successful results and display a warning with a retry action.
- History queries have a bounded wait. Without The Graph, direct name queries still work, while history and address/owner discovery are unavailable.
- Discovery failures are reported separately from a successful empty result. Large owner lists are paginated.
- Unknown dates and owners remain missing instead of receiving inferred values. Invalid dates cannot be used for reminders.
- Existing V2/V3 user-data backups are supported. Merge combines local and imported data; overwrite replaces the saved configuration. Unreadable local storage is retained for recovery and automatic writes are blocked.

## Releases

Commit your development changes, then choose one release command:

```sh
pnpm release:patch
# Or pnpm release:minor / pnpm release:major
```

Preview the steps with `pnpm release:patch --dry-run`. Preview mode reads local Git state and prints the planned commands.

The script uses remote `hibbb`, synchronizes the remote branches, merges dev into main, updates the version and full changelog, runs formatting, lint, tests and the production build, creates a release commit and annotated tag, pushes main and that tag atomically, then synchronizes and pushes dev. Pushing main triggers the existing Vercel deployment workflow. Verify deployment results in Vercel.

An actual release requires committed project changes. On failure, the script stops and preserves the current state. Inspect `git status` and continue from the failed step using the existing version, release commit and tag. If main was published but dev synchronization failed, follow the printed commands to finish syncing dev. An unpushed `chore(release)` commit blocks a new version bump until that release is completed.
