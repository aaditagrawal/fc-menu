# Checking menu state with TLA-ts

Use Node 24.22.1 and Bun 1.4.4. From the root of a clean checkout of this PR,
run these commands once on the failing checkpoint (`6627a32`) and once on the
fixed head. The checker runs locally. It needs no API or menu download.

```sh
bun install --frozen-lockfile
npx --yes tla@0.0.22 'tests/verification/*.tla.ts' -noTE -strictThrows -continue -frame
bun run test
```

The checkpoint moves the original week predicates unchanged into `currentWeek.ts`
and defers `AbortSignal` detection until a request. This lets TLA-ts import the
selectors without a browser. Expect exit 12 (21 traces across seven invariants)
and nine failing tests before, then exit 0 and 124 passing tests after. To replay
the regressions without even the import changes, run this in another clean checkout:

```sh
git switch --detach ca5e0e6
git restore --source=6627a32 -- tests/menu.test.ts src/lib/date.test.ts src/lib/staticMenuBundle.test.ts
bun install --frozen-lockfile
bun run test
```

## What the checker explores

Each cell gives generated states / distinct states / search depth. Every queue
drained. Depth is a result of breadth-first search, not a cutoff.

| Model | Inputs and limits | Before | After |
| --- | --- | ---: | ---: |
| `meals` | Monday 11:59, 12:00, 14:00 or 14:01 IST; lunch optional Monday and Tuesday, present Wednesday | 129/16/3 | 129/16/3 |
| `weeks` | All subsets of past, covering and future weeks; first, middle and last day | 265/24/3 | 265/24/3 |
| `fallback` | Three index choices × five history choices; manifest also contains the past week | 121/15/3 | 121/15/3 |
| `live` | Static through Tuesday, live through Sunday; history available or unavailable; Jain on/off | 22/7/4 | 13/4/3 |
| `refresh` | One outstanding background read, one manual refresh, either completion order, success or failure | 18/12/4 | 18/11/4 |
| `sharing` | One manifest and one week path; a reset ends the sharing obligation | 43/9/6 | 29/6/4 |
| `filters` | Four modes × eight tag combinations × optional plain dish | 833/64/4 | 833/64/4 |
| `circuit` | First three bowls in order, then any order at the other three centers, grounded or airborne, deck, reset, one lap | 173/39/6 | 173/39/6 |

`meals`, `weeks`, `filters` and `circuit` call production TypeScript. `fallback`
calls the real selectors with modeled inputs. `live`, `refresh` and `sharing`
model asynchronous steps explicitly: the checker does not execute the browser,
promises or network. `live` also uses the fixed week comparator. We changed
the transitions to match the fixes, keeping the safety requirements and input
domains. Run the client and cache regressions too: the models alone cannot
detect drift from the implementation. The client tests bundle `menu.ts` and its
lazy loader with esbuild and control the clock, DOM and fetch completions.

Five additional client cases in `tests/menu.test.ts` go beyond the `live` model.
They check a shorter bundle that covers today, a live correction on manual
refresh, a withdrawn Jain entry in the current index and Jain responses of
503 (allow a bundled fallback) versus 404 (honor the absence). To replay them
on the first fix, restore just that test file from the PR head onto `db59de7`
and run `bun test tests/menu.test.ts`. Four fail there; the 404 control passes.

Assume valid ISO dates, one court, distinct revisions, matching history and
payload dates, and a successful live Jain response in the expansion scenario.
This is a bounded safety check. It does not establish progress, fairness,
deadlock freedom, arbitrary timer or request interleavings, or correctness of
the remaining app, including service workers, rendering, Wrapped and physics.

## How to replay each reported violation

The CLI's `ProgramCode` coordinates refer to generated TLA+. The mapping below
uses the printed actions and the **original** TypeScript lines at `ca5e0e6`.
`menu.ts` is in `src/client`; other production files below are in `src/lib`.

On Thursday, October 8, 2026, `past` is Sep 28 to Oct 4, `partial` Oct 5 to 6,
`current` Oct 5 to 11, `future` Oct 12 to 18 and `later` Oct 19 to 25.

| Invariant (trace count) | Actions from the initial state and observed failure | Original source | Regression |
| --- | --- | --- | --- |
| `historyRespectsWeekOrder` (8) | Start with index `past`, history `current`. Set `readIndex` then `readHistory`, omitting unchanged values. Failing pairs: `past` or `partial` with `future` or `later`; `future` with `current`, `partial`, `past` or `later`. The later start wins instead of covering today, most recent past, then earliest future. | `menu.ts:47-51,263-282` | `tests/menu.test.ts:162` checks all 15 pairs |
| `manifestPreservesBakedChoice` (1) | `readIndex("future")` → `readHistory("future")`. A manifest containing `past` and `future` selects `past`, but the client keeps `future`. The history input isolates this failure from the first invariant. | `menu.ts:244-259` | `tests/menu.test.ts:148` isolates the manifest with history offline |
| `keepExpandedWeekDuringOutage` (2) | `backgroundCheck(true)` → `backgroundCheck(false)`, with or without a final `toggleJain()`. A history outage replaces Sunday's expanded menu with Tuesday's partial one. | `menu.ts:263-288,324-332` | `tests/menu.test.ts:194` |
| `jainFollowsLiveWeek` (1) | `backgroundCheck(true)` → `toggleJain()`. The regular menu expands, then the toggle loads the partial Jain file. | `menu.ts:161-178,206-210`, `menuData.ts:127-145` | `tests/menu.test.ts:204` |
| `firstAvailableLunch` (5) | Start at minute 719 or `setTime(720/840/841)` → `setMeals(false,false)`; also `setTime(841)` → `setMeals(true,false)`. The search stops at blank Tuesday and returns null despite Wednesday lunch. | `date.ts:67-77` | `src/lib/date.test.ts:34` also checks wraparound and no meals |
| `successfulRefreshSticks` (1) | With the idle read pending, `clickRefresh()` → `finishRefresh(true)` → `finishBackground(true)`. The older response overwrites the new menu. | `menu.ts:130-151,328-332,370-375,470-489` | `tests/menu.test.ts:125` |
| `overlappingReadsShareOneDownload` (3) | `fetchManifest()` → `fetchWeek()` → `settleManifest(false)`. The pending week disappears from the map. It stays missing after `fetchManifest()` and after `settleManifest(true)`, allowing another download. | `staticMenuBundle.ts:45-49,67-73,78-90` | `src/lib/staticMenuBundle.test.ts:59` |
