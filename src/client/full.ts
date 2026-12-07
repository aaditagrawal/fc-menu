/**
 * Interactivity for the full week view: layout switching (only the active
 * layout is ever in the DOM), the dietary filter, Jain weeks, and loading a
 * week the build did not bake.
 */
import type { DietaryFilter } from "../lib/filters";
import type { WeekMenu } from "../lib/types";
import { normalizeWeekIdToStartDate } from "../lib/weekId";
import { currentFilter, syncFilterControls, wireFilter } from "./filterControls";
import { DESKTOP_QUERY, mountLayout } from "./fullView";

type Loader = typeof import("./fullLoad");

function renderLayout(m: Loader, layout: string | undefined, week: WeekMenu): string | null {
  if (layout === "detailed") return m.fullDetailed(week);
  if (layout === "compact") return m.fullCompact(week);
  if (layout === "desktop") return m.fullDesktop(week);
  return null;
}

function initFull(root: HTMLElement) {
  const html = document.documentElement;
  const subtitle = root.querySelector<HTMLElement>("#fw-sub");
  const jainNote = root.querySelector<HTMLElement>("#jain-note");
  const errorBox = root.querySelector<HTMLElement>("#fw-error");
  const templates = [...root.querySelectorAll("template[data-l]")].filter(
    (el) => el instanceof HTMLTemplateElement,
  );
  const weekId =
    root.dataset.fixed === undefined
      ? normalizeWeekIdToStartDate(new URLSearchParams(location.search).get("id"))
      : (root.dataset.start ?? "");
  let normalSnapshot: { templates: string[]; subtitle: string } | null = null;
  let jainRequest = 0;

  function setWeek(m: Loader, week: WeekMenu) {
    for (const template of templates) {
      const markup = renderLayout(m, template.dataset.l, week);
      if (markup !== null) template.innerHTML = markup;
    }
    if (subtitle) subtitle.textContent = `${week.week} • ${week.foodCourt}`;
    mountLayout(root, true);
  }

  function restoreNormal() {
    if (!normalSnapshot) return;
    templates.forEach((template, index) => {
      template.innerHTML = normalSnapshot?.templates[index] ?? "";
    });
    if (subtitle) subtitle.textContent = normalSnapshot.subtitle;
    normalSnapshot = null;
    mountLayout(root, true);
  }

  async function loadRequested() {
    let m: Loader | null = null;
    try {
      m = await import("./fullLoad");
      setWeek(m, await m.fetchWeekMenu(weekId, "normal"));
      root.dataset.state = "ok";
      if (currentFilter() === "jain") await showJain();
    } catch (error) {
      root.dataset.state = "error";
      if (!errorBox) return;
      if (!m) errorBox.textContent = "Couldn't load the week menu";
      else if (error instanceof m.EmptyWeekError) {
        errorBox.innerHTML = m.errorState(
          "This week's menu hasn't been published yet",
          m.UNPUBLISHED_HINT,
        );
      } else errorBox.innerHTML = m.errorState("Couldn't load the week menu");
    }
  }

  async function showJain() {
    const request = ++jainRequest;
    html.classList.remove("jl", "jf");
    if (jainNote) jainNote.hidden = true;
    let week: WeekMenu | null = null;
    let absent = true;
    let m: Loader | null = null;
    try {
      m = await import("./fullLoad");
      week = await m.fetchWeekMenu(weekId, "jain");
    } catch (error) {
      absent = m !== null && error instanceof m.EmptyWeekError;
    }
    if (request !== jainRequest || currentFilter() !== "jain") return;
    if (m && week) {
      normalSnapshot ??= {
        templates: templates.map((template) => template.innerHTML),
        subtitle: subtitle?.textContent ?? "",
      };
      setWeek(m, week);
    } else {
      restoreNormal();
      html.classList.add("jf");
      if (jainNote) {
        jainNote.dataset.reason = absent ? "absent" : "error";
        jainNote.hidden = false;
      }
    }
    html.classList.add("jl");
  }

  function onFilterChange(filter: DietaryFilter) {
    if (filter === "jain") {
      void showJain();
      return;
    }
    jainRequest += 1;
    html.classList.remove("jl", "jf");
    if (jainNote) jainNote.hidden = true;
    restoreNormal();
  }

  wireFilter(root, onFilterChange);
  matchMedia(DESKTOP_QUERY).addEventListener("change", () => mountLayout(root));

  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const modeButton = target?.closest<HTMLElement>("[data-mode-set]");
    if (modeButton?.dataset.modeSet) {
      root.dataset.mode = modeButton.dataset.modeSet;
      mountLayout(root);
      return;
    }
    if (target?.closest("[data-act='jain-off']")) {
      html.dataset.filter = "all";
      try {
        localStorage.setItem("menu-dietary-filter", JSON.stringify({ dietary: "all" }));
      } catch {}
      syncFilterControls(root);
      onFilterChange("all");
    }
  });

  syncFilterControls(root);
  if (root.dataset.state === "load") void loadRequested();
  else if (root.dataset.state === "ok" && currentFilter() === "jain") void showJain();
}

const fullRoot = document.getElementById("fw");
if (fullRoot) initFull(fullRoot);
