# KebabServer Games

Static gaming utilities hosted by GitHub Pages.

## OSRS GE Scanner — Phase 2

A browser-only Grand Exchange market viewer. No backend, database, accounts, API keys, or build step.

- Free-to-play filter enabled by default; members toggle, text search, sortable prices and buy limits.
- Bulk OSRS Wiki v2 mapping and latest price requests; configurable refresh while visible (30 seconds by default), with retry cooldown and local browser cache.
- Price timestamps represent observed trades, not guaranteed executable prices. Missing data is shown as unavailable.
- Source: [OSRS Wiki real-time prices](https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices).

## Publish

In Settings → Pages, select **Deploy from a branch**, **main**, **/(root)** and Save. The expected project URL is https://kebabserver.github.io/Games/ and the scanner is at /Games/osrs/.

## Develop

Run `python3 -m http.server 8000` from the repository root and visit http://localhost:8000/osrs/. Run `node --test tests/*.test.mjs` for the market data unit tests. Browser API access must be verified on the published site; no proxy is used.

Phase 2 adds High Alchemy and patient flipping scanners. Alchemy includes live nature rune prices and optional fire rune costs. Flipping subtracts estimated 2% GE tax, capped at 5m per item, with a conservative exemption list; bonds excluded. Hourly volumes are fetched at most every five minutes and ignored when older than three hours. Default filters: F2P, positive profit, 20 relevant trades/hour and prices no older than 60 minutes. Estimates are not guaranteed fills; check offers in-game. Phase 3 will add the budget and bond optimizer.

Contextual help: circled question marks open explanations on hover, keyboard focus or tap. Escape or an outside click closes them. See the [GE rules](https://oldschool.runescape.wiki/w/Grand_Exchange) for details.

The compact interface uses a single opportunities table with Alchemy/Flipping modes, always ranked by descending estimated net profit per item. Batch profit remains visible for context. Advanced filters are collapsible.

Comparison columns: Alc profit (insta) = high alch − instant-buy − rune costs; Alc profit (Slow buy) = high alch − instant-sell − rune costs; Flip margin = instant-buy − instant-sell (before tax). Missing or stale inputs show a dash. Existing opportunity filters and ranking remain mode-specific: instant alchemy profit or net flip profit.

Both trading modes display raw Instant-buy and Instant-sell prices separately, with stale or missing observations shown as a dash. In Flipping mode these replace the redundant target buy/sell columns: the patient buy target is Instant-sell, and the patient sell target is Instant-buy. Alchemy mode retains total cost including runes and alch value.

The raw Flip margin column is hidden in both modes. Flipping retains net profit after tax and both observed prices.

Click any table column heading to sort, and click again to reverse the order. The initial sort is highest net profit in each mode; selected sorting persists independently for each mode during the page session. Sorting precedes pagination and missing values stay at the bottom.

Low Alchemy is an optional third mode, hidden by default. Enable Show Low Alchemy under Options & advanced filters. The browser remembers the visibility setting in localStorage. Low Alchemy uses the API lowalch field, one nature rune and three fire runes without a fire staff, 21 Magic and 31 XP per cast. Low mode sorts and filters by its own estimated instant profit.

Price Check mode reuses the same table and includes all mapped GE items, independent of profit, trade volume and freshness. It defaults to all membership types, with a separate membership selection from trading modes. Prices and their ages are displayed independently; no observation is shown as a dash. All columns remain sortable.

The Refresh button requests the latest price feed immediately when available, subject to a 15-second minimum cooldown. The adjacent elapsed-time indicator updates every second from the last successful price fetch timestamp, including when displaying a cached snapshot. Failed requests do not reset it.

Options & advanced filters includes Disable hourly volume (unchecked by default). When enabled, the setting hides the volume column and minimum-volume filter in all modes, bypasses the liquidity filter and skips future hourly-volume API requests. The setting is saved in localStorage. Price polling continues at the selected interval; re-enable volume to resume loading it on the next refresh.

Amulet Enchanting: /Games/osrs/enchanting/ — separate static calculator with ten amulet recipes, F2P default, Magic level, quantity, staff, instant/patient price selection, estimated tax, profit, ROI, capital, XP and cast-rate estimates. Uses the shared Wiki API and browser cache with configurable polling, and excludes stale inputs from profit estimates. No database or backend.

High and Low Alchemy include a sortable Max alc b/o (maximum break-even buy price) column: floor(fixed alchemy value − current spell rune cost). It respects the staff setting and is not shown in Flipping or Price Check.

Both calculators share a saved Auto-refresh preference: 15, 30 (default), 60, 120 or 300 seconds, or Manual only. Changes apply immediately, including across tabs. Initial load still fetches prices in Manual only mode. Manual refresh has a 15-second minimum cooldown and cannot overlap a running request. Hidden tabs pause automatic polling. Hourly volumes and mapping retain their original cache schedules. Faster polling does not ensure fresher source data.

Click an item name in any scanner or enchanting table to copy its exact GE name instead of opening the Wiki. The last selected row stays highlighted across price refreshes, sorting and filtering within the page session; clicking another item moves the highlight. Both names in an enchanting recipe can be copied independently. A status message reports clipboard success or failure.

Smart Alch ranks independent high-alchemy purchase plans by estimated net profit for a quantity capped by budget including runes, casts/hour, listed unused GE buy limit and a configurable share of relevant hourly volume (default 10%). Default budget 1m GP; instant and patient price sides selectable. Freshness is limited to 10 minutes or a stricter configured filter. Volume-disabled mode produces theoretical quantity ceilings without liquidity estimates. All calculations run locally, and fills are not guaranteed.

Smart Flipping ranks independent single-cycle buy-and-resell plans by net batch profit after estimated GE tax. Shares the Smart Alch budget (1m GP by default) and hourly market share (10% default). Both price sides must be fresh (10 minutes maximum), and minimum ROI defaults to 0.5%. Conservative hourly pricing narrows the spread using hourly averages when available and enabled. Quantity is capped by budget, unused buy limit and a fraction of the smaller hourly trade side, if volume is enabled. No fill or time prediction; no backend.

GE buy-limit markers: tick the checkbox beside any scanner item when the personal GE limit is exhausted. The row is crossed out, with an estimated reset countdown; untick to clear. Expiries are stored by item ID in localStorage, survive reloads and synchronize between tabs. The default is four hours after marking; set the remaining minutes under options before marking to account for the actual timer starting at the first GE purchase. Smart Alch and Smart Flipping move marked rows below available opportunities and set suggested quantity/capital/plan profit to zero. The markers assume one account in this browser; no partial purchase tracking, shared-limit grouping or game-account access.

The GE limit summary counts distinct active markers and sums their individual four-hour buy limits across the full item mapping, regardless of category, search, filters or pagination. Expiry or unmarking reduces the total; unavailable limits are reported separately. It is an estimate of units represented by full-limit marks, not lifetime alchemy history. Click a star beside any scanner item to toggle a saved favorite. Favorites persist in localStorage, sync across tabs and never expire with buy-limit marks. Favorites only filters the current category; Price Check shows saved items even if not profitable (subject to search and membership filters).

The crossed-out unit counter appears as a highlighted headline metric next to the bond price, with the number of marked item types underneath. It retains the existing active-cooldown sum and updates on marking, unmarking, expiry and metadata loading.

Quests page: /Games/osrs/quests/ — searchable static quest-name catalogue with membership filters, sortable QP/difficulty/length columns, and requirement/reward summaries from pinned osrs-tools packages loaded via esm.sh, cached locally. November 2026 additions have partial seeded summaries; Wiki links provide current full details. If the CDN is unavailable the name index remains usable. No backend or database.

Reward audit (2026-12-17): partial review of indexed Wiki excerpts plus November 3 XP updates from OSRSDB and OSRS Tools. Direct Wiki pages inaccessible in review environment. 18 update entries included; unchecked old package rewards are hidden by default and optional for reference, not merged into reviewed rewards. Every row links directly to the Wiki Rewards section. This is not a completed per-quest audit.

Potion Decanting: /Games/osrs/decanting/ — compares higher-dose conversions using whole-number single-source recipes and exact single-output mixed recipes, with live GE prices and per-output tax. F2P by default (manual decanting; Bob Barter's noted bulk service is members-only). Search, membership, target dose, budget, freshness, instant/patient trade sides, sortable profit and ROI, and a budget/unused listed input limit plan. Active GE limit markers are respected. Hourly market quantity is indicative and not used as a quantity cap; empty vials have no credited value. Uses existing shared price cache, polling preferences, hourly volume toggle and item-copy controls. Named potion family detection excludes non-potion charged items; unusual fluids and multi-output mixed-source routes are not exhaustive.

Dragonhide Tanning: /Games/osrs/tanning/ — members-only NPC tanning calculator covering green, blue, red and black hides, 20 GP standard / 45 GP Canifis tanning fee, optional extra cost per hide, editable capital and tanning rate, selected instant/patient offer sides, per-item GE tax, net profit, ROI, theoretical GP/h and a budget/unused listed GE limit plan. Shows raw and finished leather selected-side and total hourly trade volume, plus smaller-side market quantity. Reuses common price and hourly caches, refresh and volume preferences, manual buy-limit markers and item name copy controls. Not a fill prediction, no Lunar spell support.
