## Food Court Menus

Fast, friendly viewer for weekly mess/food-court menus with time-aware highlighting in Indian Standard Time (IST). Menu data comes from the Food Court API and is baked into static pages at build time.

## Contributions, Please

Contributions focus on code improvements, UI enhancements, and feature development. Data is managed through the Food Court API at https://tikm.coolstuff.work/docs/reference.

### Highlights
- Instant first paint: the current week is pre-rendered into the HTML; a tiny inline script picks today's day and the live/upcoming meal from your clock (in IST) before the first frame
- Minimal “playing card” UI with icons for Breakfast/Lunch/Snacks/Dinner
- Horizontal scroll-snap carousel: highlights the primary meal, dims the rest, centers the current one
- Veg / Non-Veg / Jain filters, full week view, past and upcoming weeks
- Works offline as a PWA
- Fully responsive for mobile, tablets, and laptops

### Tech
- [Astro](https://astro.build), static output, no UI framework at runtime on the menu pages
- React and three.js load only on the Wrapped 2026 and Plate Park pages, as Astro islands
- TypeScript, plain CSS (OKLCH tokens, light/dark/system themes)
- A few KB of vanilla client scripts; Geist Sans, self-hosted

---

## Getting Started

Prereqs: Bun.

Development server:
```bash
bun install
bun run build:menu-data   # fetch the menu bundle into public/data/menu-bundle
bun run dev
```

Production build (static site in `dist/`):
```bash
bun run build
```

Tests, lint, typecheck:
```bash
bun run test
bun run lint
bun run typecheck
```

Static menu bundle configuration:
```env
MENU_API_URL=https://tikm.coolstuff.work
```

`bun run build` fetches menu history from `MENU_API_URL` into `public/data/menu-bundle` (`manifest.json`, the few-hundred-byte `current.json`, and content-hashed week files), then pre-renders every page. Informational lines (allergy notes and similar) are stripped from menus at this step.

### How freshness works
The home page ships with the week that was current at build time. After first paint the page checks `current.json` in the background; if a newer or revised week exists (or a menu was uploaded after the last deploy, in which case it asks the live API), it swaps that week in. A dismissible notice appears when the newest week is older than the current IST week.

---

## Project Structure
- `src/pages/` — routes: `/`, `/weeks`, `/week/[id]`, `/week/[id]/full`, `/week/full?id=…`, `/contributing`, `/wrapped-2026/*`, `/plate-park`
- `src/components/` — Astro components (menu view, full week view, filters)
- `src/lib/` — data decoding, IST date logic, dietary filters, and the HTML renderers shared by the build and the browser
- `src/features/` — the React islands: Wrapped 2026 decks and the Plate Park game
- `src/client/` — browser scripts (inline IST boot, menu controls, theme/offline chrome)
- `src/data/weeks/` — build-time readers for the static menu bundle
- `scripts/build-menu-data.mjs` — fetches and writes the static menu bundle
- `public/sw.js` — service worker (separate static and menu-data caches)

---

## Deployment
Vercel detects Astro and runs `bun run build`, serving `dist/`. Cache headers for the menu bundle, hashed assets, and the service worker live in `vercel.json` (mirrored in `public/_headers` for the Cloudflare Workers deployment configured in `wrangler.jsonc`).
