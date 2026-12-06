## Contributing

Thanks for your interest in improving the Food Court Menus project! The app now uses an external API for data, so contributions focus on code improvements, UI enhancements, and feature development.

### Code of Conduct
Be kind and respectful. Assume positive intent. Keep discussions constructive and focused on solving problems.

---

## Quick Start (Dev)

Prereqs: Bun.

```bash
bun install
bun run build:menu-data
bun run dev
```
Open http://localhost:4321.

Build, lint & typecheck:
```bash
bun run build
bun run lint
bun run typecheck
```

### Type checking

Run `bun run typecheck` to check the project with [tsrs](https://github.com/oxc-project/tsrs).
The build runs this command after `astro build`. Keep this check in the build script.
Logic lives in `.ts` files under `src/lib` and `src/client` so it is covered; `.astro`
components stay thin.

---

## Project Conventions

Tech stack: Astro (static output), TypeScript, plain CSS.

- **TypeScript**: strict mode; avoid `any`. Prefer explicit types on exported APIs.
- **Markup**: menu HTML comes from the renderers in `src/lib/render.ts` and `src/lib/renderFull.ts`, used both at build time and in the browser, so the two never drift.
- **Client JS**: keep it small and vanilla. Code needed only for uncommon paths (another week, Jain menus) belongs in the on-demand `menuLoad` / `fullLoad` chunks.
- **Styling**: tokens and shared components in `src/styles/global.css`; page-only styles next to the page. Keep UI minimalist and consistent.
- **API Integration**: Data is fetched from external Food Court API. Handle loading states and errors gracefully.
- **UX**: prioritize "upcoming meal first" logic and responsiveness.

---

## Submitting Changes

1) Fork and create a feature branch.
2) Make your changes and ensure:
   - `bun run lint` passes
   - `bun run typecheck` passes
   - `bun run build` succeeds
3) Open a PR with a concise description and screenshots if UI changes.
4) If you used AI to vibecode your contribution, please include the prompt(s) in the PR description.

Thank you for contributing!


