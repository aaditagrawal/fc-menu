import react from "@astrojs/react";
import { defineConfig } from "astro/config";

/**
 * Vite wraps every dynamic `import()` in a ~1.9 KB preload helper (CSS and
 * dependency preloading). The on-demand chunks here import no CSS and their
 * dependencies are already loaded, so the helper would be pure overhead on
 * every page. Replace it with a pass-through.
 */
const leanDynamicImports = {
  name: "fc-menu:lean-dynamic-imports",
  enforce: "pre",
  apply: "build",
  load(id) {
    if (id === "\0vite/preload-helper.js") {
      return "export const __vitePreload = (load) => load();";
    }
    return null;
  },
};

const resolvedMenuApiUrl = (
  process.env.PUBLIC_MENU_API_URL ||
  process.env.NEXT_PUBLIC_MENU_API_URL ||
  process.env.MENU_API_URL ||
  "https://tikm.coolstuff.work"
).replace(/\/$/, "");

// Pure static output: `dist/` is plain HTML/CSS/JS that Vercel (framework
// preset "Astro") and Cloudflare Workers assets serve as-is.
export default defineConfig({
  site: "https://tikmit.com",
  output: "static",
  trailingSlash: "ignore",
  build: {
    // Inline the (small) stylesheet into every page: no render-blocking
    // request before first paint.
    inlineStylesheets: "always",
    format: "directory",
  },
  compressHTML: true,
  devToolbar: { enabled: false },
  // React is only for the Wrapped 2026 and Plate Park islands; menu pages ship none.
  integrations: [react()],
  vite: {
    define: {
      "import.meta.env.PUBLIC_MENU_API_URL": JSON.stringify(resolvedMenuApiUrl),
    },
    plugins: [leanDynamicImports],
    build: {
      // Keep client JS as real, cacheable module files.
      assetsInlineLimit: 0,
    },
  },
});
