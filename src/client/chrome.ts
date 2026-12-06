/**
 * App chrome shared by every page: theme switcher, offline banner, service
 * worker registration, and the two-tap "Reset App Data" buttons.
 */
import { RESET_PARAM } from "../lib/resetParam";
import { SPINNER_SVG } from "../lib/icons";

type Theme = "light" | "dark" | "system";

const html = document.documentElement;
const darkQuery = matchMedia("(prefers-color-scheme: dark)");

const THEME_LABELS = {
  light: "Switch to dark mode",
  dark: "Switch to system mode",
  system: "Switch to light mode",
} satisfies Record<Theme, string>;
const NEXT_THEME = { light: "dark", dark: "system", system: "light" } satisfies Record<
  Theme,
  Theme
>;

function parseTheme(value: string | null | undefined): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

function applyTheme(theme: Theme) {
  // Like next-themes' disableTransitionOnChange: no half-animated recolor.
  const freeze = document.createElement("style");
  freeze.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.append(freeze);
  const dark = theme === "dark" || (theme === "system" && darkQuery.matches);
  html.dataset.theme = theme;
  html.classList.toggle("dark", dark);
  html.style.colorScheme = dark ? "dark" : "light";
  void getComputedStyle(document.body).opacity;
  setTimeout(() => freeze.remove(), 1);
  const label = document.querySelector("#theme-btn .sr");
  if (label) label.textContent = THEME_LABELS[theme];
}

const themeButton = document.getElementById("theme-btn");
const themeLabel = themeButton?.querySelector(".sr");
if (themeLabel) themeLabel.textContent = THEME_LABELS[parseTheme(html.dataset.theme)];
themeButton?.addEventListener("click", () => {
  const next = NEXT_THEME[parseTheme(html.dataset.theme)];
  try {
    localStorage.setItem("theme", next);
  } catch {}
  applyTheme(next);
});
darkQuery.addEventListener("change", () => {
  if (parseTheme(html.dataset.theme) === "system") applyTheme("system");
});
window.addEventListener("storage", (event) => {
  if (event.key === "theme") applyTheme(parseTheme(event.newValue));
});

// Offline banner: shown while offline, then "Back online" for three seconds.
const banner = document.getElementById("offline");
let bannerTimer: ReturnType<typeof setTimeout> | undefined;
function updateBanner(event?: Event) {
  if (!banner) return;
  clearTimeout(bannerTimer);
  if (!navigator.onLine) {
    banner.dataset.state = "off";
  } else if (event && banner.dataset.state === "off") {
    banner.dataset.state = "on";
    bannerTimer = setTimeout(() => {
      banner.dataset.state = "";
    }, 3000);
  } else if (!event) {
    banner.dataset.state = "";
  }
  banner.setAttribute("aria-hidden", String(!banner.dataset.state));
}
window.addEventListener("online", updateBanner);
window.addEventListener("offline", updateBanner);
updateBanner();

// The reset param only keeps the recovery reload out of the HTTP cache; drop
// it once the fresh page is up so it isn't copied or shared.
const url = new URL(location.href);
if (url.searchParams.has(RESET_PARAM)) {
  url.searchParams.delete(RESET_PARAM);
  history.replaceState(history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * Two-tap confirm: arming disarms itself after a few seconds, and a confirm
 * tap inside the double-tap window is ignored, so one fast double-tap can't
 * arm and wipe in a single motion.
 */
const DISARM_AFTER_MS = 5000;
const MIN_CONFIRM_DELAY_MS = 500;
const disarmTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

function onReset(button: HTMLButtonElement) {
  const stage = button.dataset.stage ?? "idle";
  if (stage === "resetting") return;
  if (stage === "idle") {
    button.dataset.stage = "confirm";
    button.dataset.armedAt = String(Date.now());
    button.classList.add("armed");
    button.textContent = "Confirm Reset?";
    disarmTimers.set(
      button,
      setTimeout(() => {
        button.dataset.stage = "idle";
        button.classList.remove("armed");
        button.textContent = "Reset App Data";
      }, DISARM_AFTER_MS),
    );
    return;
  }
  if (Date.now() - Number(button.dataset.armedAt ?? 0) < MIN_CONFIRM_DELAY_MS) return;
  clearTimeout(disarmTimers.get(button));
  button.dataset.stage = "resetting";
  button.classList.remove("armed");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.innerHTML = `${SPINNER_SVG}Resetting...`;
  // Loaded only when actually needed. Any failure — including the offline
  // refusal — falls back to a plain reload, which the cached app still answers.
  import("../lib/hardReset")
    .then((module) => module.hardResetAndReload())
    .catch(() => location.reload());
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const reset = target?.closest("[data-reset]");
  if (reset instanceof HTMLButtonElement) onReset(reset);
  else if (target?.closest("[data-act='retry']")) location.reload();
});

function registerServiceWorker() {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
if ("serviceWorker" in navigator) {
  const register = registerServiceWorker;
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
