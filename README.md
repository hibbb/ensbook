# ENSBook v3

Track second-level `.eth` names across ENSv1 and ENSv2 on Ethereum mainnet. Check holders, renewal deadlines and market prices in one list without connecting a wallet.

<p align="center">
  <img src="./public/logo-glasses-with-title-870-500.png" alt="ENSBook Logo" width="300">
</p>

<p align="center">
  <a href="./README.md"><strong>English</strong></a> | <a href="./README.zh.md">简体中文</a>
</p>

<p align="center">
  <a href="https://react.dev/">
    <img src="https://img.shields.io/badge/React-18-blue?style=flat-square&logo=react" alt="React">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript" alt="TypeScript">
  </a>
  <a href="https://vite.dev/">
    <img src="https://img.shields.io/badge/Vite-Fast-yellow?style=flat-square&logo=vite" alt="Vite">
  </a>
</p>

[Open ENSBook](https://www.ensbook.xyz/home) · [Explore 999 Club](https://www.ensbook.xyz/collection/999) · [Changelog](./CHANGELOG.md)

## Getting started

On **Home**, enter `alice.eth, bob, @alice.eth` and press Enter. Mix names, addresses and queries separated by spaces or commas. ENSBook normalizes names, removes duplicates and appends the results to your local watchlist.

| Input                    | What you get                            |
| ------------------------ | --------------------------------------- |
| `alice` or `alice.eth`   | Just `alice.eth`                        |
| A full Ethereum address  | V1 and V2 names held by that address    |
| `@alice` or `@alice.eth` | Names held by the holder of `alice.eth` |

Each submission accepts up to 1,000 direct names, 20 addresses and 20 `@` queries. Split large batches before submitting. The parser skips the entire input if it exceeds 10,000 UTF-16 code units.

**Home saves results. Mine saves rules.** To follow a portfolio over time, save addresses, names or `@` queries in **Settings → My Collection**. Mine runs those queries when you open it. You can make Mine your default page. Choose English or Simplified Chinese under **Settings → Language**.

Select an owner to open **Account Portfolio**. Visiting `/account/alice.eth` directly resolves the name to an ETH address and shows that address’s holdings. If Alice holds `alice.eth` and points it to Bob’s address, `@alice.eth` finds Alice’s names, while `/account/alice.eth` shows Bob’s.

You can also browse [999 Club](https://www.ensbook.xyz/collection/999) (`000.eth` through `999.eth`) and [BIP39 Club](https://www.ensbook.xyz/collection/bip39). Select `+` in a collection, Account Portfolio or Mine to add a name to Home.

## Organizing your list

- **Ratings and memos** — Select a row number to cycle through rating colors. Use the memo icon to write up to 200 characters. The `v2` superscript identifies the protocol version. The `9` and `B` badges indicate 999 and BIP39 membership.
- **Filters and sorting** — Combine filters for status, version, length, rating, memo presence, owner and available actions. Sort by name, owner, registration date or expiry. Missing dates come last. Home, Mine and each collection remember their own views. Account pages share one view.
- **Removing names** — On Home, `×` removes one row. Category Delete removes a group by status, length or protocol version across **all pages of the filtered results**. With an owner filter active, bulk removal skips rows whose holder is still unverified.
- **Clear All** — After confirmation, this clears all of Home, including hidden rows, and resets the Home view. Removing names preserves ratings and memos and has no effect on ownership.

The table shows local names and ratings first, then prioritizes on-chain status. History, primary names and market quotes load independently. Desktop requests quotes only for rows in or near the viewport. Below 640 pixels, the table keeps row numbers and ratings, names, status and add or remove controls. It skips per-row quotes for the hidden market column.

## Name dashboard

**Click or tap the name** to open its dashboard. On mobile you can still review lifecycle dates, holders, market activity and related sites. You can also copy the name, edit a memo, change the rating or set a reminder.

- **Owner** shows the holder, including the underlying holder of a wrapped V1 name. During grace, ENSBook shows the holder at expiry only when the evidence matches that registration. A primary name replaces an address only after reverse and forward resolution agree.
- **Management and resolution** loads on demand for active names with a confirmed NFT and holder. Details can include the manager of an unwrapped V1 name, the resolver contract and the V2 subregistry. The resolved ETH address stays in address form. While ENSBook verifies previous configuration values, it marks them as cached and disables copying them.
- **Related sites** explains the icons in the Info column. Links include the ENS App, ENS Explorer, Grails and a search for matching DNS registrations. OpenSea links appear for every status except Available. Etherscan links require a confirmed NFT.

## Status, registration and renewal

ENSBook reads current state, expiry and ownership at the same Ethereum mainnet block. It uses The Graph to discover holdings and retrieve history. Indexing can lag, and a failed query leaves the account’s holdings unresolved.

| Status    | How ENSBook interprets it                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Active    | The name has not expired and can be renewed.                                                                                       |
| Grace     | The name has expired and can still be renewed. ENSBook uses 90 days for V1 and 28 days for V2.                                     |
| Premium   | The 21 days after grace. The USD figure estimates the temporary surcharge locally and excludes base registration and network fees. |
| Released  | Records show a prior registration and both grace and premium have ended.                                                           |
| Available | Registration is confirmed open. Incomplete history can put a previously registered name in this category.                          |
| Unknown   | There is too little reliable data to determine the status. Missing data cannot establish availability.                             |

**Protocol version, lifecycle and registration eligibility are separate.** An unknown version tells you nothing about availability. If an on-chain refresh fails, previous Available, Released and Premium results revert to Unknown. Active and Grace may remain visible with a warning and a retry option. Stale results cannot enable registration or renewal.

Use the Action column or dashboard to open the [official ENS App](https://app.ens.domains/). Connect your wallet, check eligibility and final fees, and sign there.

| Action                            | Example path in the ENS App |
| --------------------------------- | --------------------------- |
| Register when eligible            | `/register/alice.eth`       |
| Renew V1                          | `/renew-v1/alice.eth`       |
| Renew V2                          | `/renew/alice.eth`          |
| Renew with an unconfirmed version | `/alice.eth`                |

Reminders target expiry for active names and the renewal deadline during grace. Only valid future dates qualify. ICS exports include the selected alerts. Set Google Calendar notifications in the event editor.

## OpenSea market data

ENSBook requests market data only for **Active or Grace** names with a confirmed NFT. For unwrapped V1 names it uses the Base Registrar and `labelhash`. Wrapped V1 names use NameWrapper and `namehash`. V2 uses the current token ID returned by the ETH Registry.

The table shows the lowest listing and best offer. The dashboard adds currencies, seller and bidder addresses, time left, offer scope (item, trait or collection) and up to three recent sales with transaction links. Sales follow the current NFT. After migration or re-registration, sales of a different NFT stay separate.

The browser caches listings and offers separately in IndexedDB. Prices stay fresh for 2 hours and confirmed empty results for 4 hours. During a refresh or after a failure, a cached price may remain visible for up to 12 hours from the last successful check. Expired orders are never shown.

Grace-period orders are for reference. Renew first and check the order again on OpenSea before trading. A failed market request can leave prices missing or out of date, even when orders exist. On-chain status loads independently.

## Local data and backups

Your watchlist, ratings, memos, saved rules and view preferences live in `localStorage` for the current browser and site. They do not sync automatically across devices or domains. The browser sends public names, addresses or NFT identifiers to the configured RPC provider, The Graph and OpenSea as needed.

**Export a JSON backup from Settings → Data Management before clearing browser data or changing devices or domains.** ENSBook accepts V2 and V3 user data backups. Backup versions are independent of ENS protocol versions.

- **Merge** combines local and imported data. Imported values take precedence on conflicts.
- **Overwrite** replaces local data after a second confirmation. In the first import dialog, select **OK** to merge or **Cancel** to reach the overwrite confirmation.
- If stored data is unreadable, ENSBook blocks automatic writes to protect the original. You can download raw text for manual recovery. This file cannot be imported directly as a JSON backup. Keep both backups and recovery files private as they may contain personal memos.

## Development

Use pnpm 10. The project’s `.npmrc` selects Node.js 24 for pnpm commands and scripts. The first run may download Node.js. Run `pnpm install --frozen-lockfile`, configure the variables you need in `.env.local`, then run `pnpm dev`.

| Variable                | Purpose                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `VITE_ALCHEMY_API_KEY`  | Ethereum mainnet RPC for current state, ownership and resolution.                                            |
| `VITE_SUBGRAPH_API_KEY` | Portfolio discovery, `@` queries and history. Direct name lookups can still read on-chain status without it. |
| `VITE_OPENSEA_API_KEY`  | Optional V1 and V2 listings, offers and sales.                                                               |

`VITE_*` values are visible in the browser bundle. Use keys suitable for public clients and restrict origins and quotas with each provider. After rotating a key, update the corresponding deployment environment and rebuild.

ENSBook uses React, TypeScript, Vite, Tailwind CSS and i18next. The [name query hook](./src/hooks/useEnsData.ts) coordinates viem and subgraph queries with TanStack Query. See the [service configuration](./src/config/env.ts), [contract addresses](./src/config/contracts.ts), [read-only ABIs](./src/abis/index.ts) and [lifecycle logic](./src/utils/lifecycle.ts).

Run `pnpm format:check` for formatting, `pnpm lint` for static checks and `pnpm test` for Vitest. `pnpm build` type-checks the project and writes the production bundle to `dist/`. Use `pnpm preview` to serve it locally. Configure the host to serve `index.html` for client-side routes, as in the [Vercel configuration](./vercel.json).

## Releases for maintainers

Set up `git-cliff`, the `hibbb` remote and local `dev` and `main` branches. Commit development changes and start with a clean working tree. Preview the steps with `pnpm release:patch --dry-run`, which only reads local state.

For a release, choose one of `pnpm release:patch`, `pnpm release:minor` or `pnpm release:major`. The [release script](./scripts/release.js) syncs branches, merges `dev` into `main`, updates the version and changelog, then runs formatting checks, lint, tests and the build. On success it creates a release commit and annotated tag, pushes `main` and that tag atomically, then syncs and pushes `dev`. Pushing `main` triggers the Vercel production deployment. Verify the deployment separately.

If a step fails, inspect `git status` and resume from that step. Reuse the existing version, release commit and tag. If `main` was already pushed, finish syncing `dev` only.
