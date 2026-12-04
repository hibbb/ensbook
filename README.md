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
  <a href="https://wagmi.sh/">
    <img src="https://img.shields.io/badge/Wagmi-v3-grey?style=flat-square" alt="Wagmi">
  </a>
  <a href="https://vitejs.dev/">
    <img src="https://img.shields.io/badge/Vite-Fast-yellow?style=flat-square&logo=vite" alt="Vite">
  </a>
</p>

---

## 📖 Introduction

**ENSBook** is a decentralized ENS management terminal built on the **Local-First** philosophy.

ENSBook reads Ethereum mainnet contracts and The Graph indexes to observe ENSv1 and ENSv2 names. Watchlists, notes, levels and view preferences stay in browser local storage. Registration and renewal links open the selected name in the official ENS App.

## ✨ Key Features

### ⚡ **High-Performance Search**

- **Web Worker Engine**: Built-in multi-threaded parser handles text, addresses, and mixed formats in milliseconds. Whether pasting 10 or hundreds of domains, the interface remains fluid.
- **Smart Classification**: Automatically identifies and categorizes standard domains, Ethereum addresses, and specific holder queries (`@example.eth`).

### 🔍 **Intelligent Table Views**

- **Multi-Dimensional Filtering**: Drill down into your data by **Status** (Available, Grace, Premium), **Length**, **Wrapped State**, **Ownership**, or **Memo** presence.
- **Instant Sorting**: Sort thousands of names instantly by Expiry Date, Registration Date, Name, or Length to find what matters most.
- **Context Awareness**: View states (filters & sorting) are saved independently for each collection, remembering exactly how you left them.

### ☯️ **Dual-Mode Workflow**

ENSBook designs two complementary workspaces for different user needs:

- **Home (The Scratchpad)**: A free-form area for **temporary, high-frequency operations**. Paste text, filter, set reminders, and clear. Perfect for quick tasks and bulk processing.
- **Mine (The Portfolio)**: A persistent workspace defined by **rules** (e.g., "my wallet address", "specific keywords"). It automatically tracks your long-term assets and synchronizes view states.

### 🔒 **Data Sovereignty & Backup**

- **Zero Backend**: Your **Watchlist**, **Private Memos**, and **View Preferences** are stored entirely in your browser's `localStorage`. We do not collect any user data.
- **Full Portability**: Supports one-click export to standard JSON files with flexible **"Merge"** and **"Overwrite"** import strategies, ensuring your asset configuration is safe, portable, and never lost.

### ENSv1 and ENSv2

- Current owners, expiry dates and registration eligibility come from RPC reads at a single block. Indexed data supplements historical dates.
- V1 wrapped and unwrapped names are distinguished from V2 names. A missing owner is shown as missing, and failed queries do not imply availability.
- Released means that registration history confirms a completed expiry cycle. Available means registration is currently possible, with incomplete or absent history.
- The Action column opens official registration or renewal pages. Expiry reminders support calendar export.
- Market quotes cover supported V1 assets. V2 NFT links use the registry's current token ID.

### 💎 **Curated Collections**

- **Built-in Access**: Comes pre-loaded with iconic ENS communities like the **999 Club** and **BIP39 Club**.
- **Instant Insight**: Instantly monitor the registration status, expiration timeline, and ownership distribution of these foundational assets without manual configuration.

### 🌍 **Native Internationalization**

- **Dual Language Support**: Built-in support for **English** and **Simplified Chinese**, respecting user habits in the Web3 community.
- **Persistent Settings**: Language preferences are saved locally and automatically applied upon return.

## 🛠️ Tech Stack

- **Core**: React 18, TypeScript, Vite
- **Web3**: Wagmi v3, Viem, ConnectKit
- **Data**: Ethereum RPC, The Graph (GraphQL)
- **State**: TanStack Query (React Query), Custom Local Store
- **i18n**: i18next, react-i18next
- **Styling**: Tailwind CSS, FontAwesome

## Development

Use Node.js 22 or later and pnpm. Run `pnpm install`, then `pnpm dev`.
Configure `VITE_ALCHEMY_API_KEY`, `VITE_SUBGRAPH_API_KEY`, and
`VITE_WALLET_CONNECT_PROJECT_ID` in a Vite environment file.
`VITE_OPENSEA_API_KEY` is optional. Frontend keys are visible to the browser,
so apply provider restrictions for your deployment origin.

RPC is required for current name state. Without The Graph, direct name queries
still work but history and address/owner discovery are unavailable. Query failures
are reported separately from empty results. Failed background refreshes retain
the last successful results with a warning.

Run `pnpm build` for the production build and `pnpm lint` for static checks.
After ABI changes, run `pnpm wagmi:generate`.
