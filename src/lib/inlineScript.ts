import path from "node:path";
import { build } from "esbuild";

/**
 * Bundle a client entry into a minified IIFE for an `is:inline` script.
 *
 * Astro's processed scripts are deferred modules, which cannot run before
 * first paint. The IST boot scripts must, so they are bundled here at build
 * time — sharing the same `src/lib` date logic as everything else — and
 * emitted inline right after the markup they adjust. Cached per build.
 */
const bundles = new Map<string, Promise<string>>();

export function inlineScript(entry: string): Promise<string> {
  let bundle = bundles.get(entry);
  if (!bundle) {
    bundle = build({
      entryPoints: [path.join(process.cwd(), "src", "client", entry)],
      bundle: true,
      minify: true,
      write: false,
      format: "iife",
      target: "es2020",
      legalComments: "none",
    }).then((result) => result.outputFiles[0]?.text.trim() ?? "");
    bundles.set(entry, bundle);
  }
  return bundle;
}

/**
 * Runs in `<head>` before any CSS applies: resolves the theme (no flash of the
 * wrong theme) and the saved dietary filter (CSS hides filtered items from the
 * very first paint). Kept hand-written and tiny.
 */
export const HEAD_SCRIPT = `(function(){var d=document.documentElement,t,f="all",k;try{t=localStorage.getItem("theme");var v=JSON.parse(localStorage.getItem("menu-dietary-filter")||"{}").dietary;if(/^(all|veg-only|non-veg-only|jain)$/.test(v))f=v}catch(e){}if(t!=="light"&&t!=="dark")t="system";k=t==="dark"||t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches;d.dataset.theme=t;d.dataset.filter=f;d.classList.toggle("dark",k);d.style.colorScheme=k?"dark":"light"})()`;
