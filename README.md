# KebabServer Games

Static gaming utilities hosted by GitHub Pages.

## OSRS GE Scanner — Phase 1

A browser-only Grand Exchange market viewer. No backend, database, accounts, API keys, or build step.

- Free-to-play filter enabled by default; members toggle, text search, sortable prices and buy limits.
- Bulk OSRS Wiki v2 mapping and latest price requests; 60-second refresh while visible, with retry cooldown and local browser cache.
- Price timestamps represent observed trades, not guaranteed executable prices. Missing data is shown as unavailable.
- Source: [OSRS Wiki real-time prices](https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices).

## Publish

In Settings → Pages, select **Deploy from a branch**, **main**, **/(root)** and Save. The expected project URL is https://kebabserver.github.io/Games/ and the scanner is at /Games/osrs/.

## Develop

Run `python3 -m http.server 8000` from the repository root and visit http://localhost:8000/osrs/. Run `node --test tests/*.test.mjs` for the market data unit tests. Browser API access must be verified on the published site; no proxy is used.

Phase 2 will add alchemy and flipping profit calculations. Phase 3 will add the budget and bond optimizer.
