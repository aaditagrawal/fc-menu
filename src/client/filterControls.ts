import { isDietaryFilter, setFilterState, type DietaryFilter } from "../lib/filters";

/**
 * The dietary filter lives on `<html data-filter>` — set before first paint by
 * the head script from localStorage — so CSS hides items and marks the active
 * pill without any script having run. These helpers keep ARIA state and
 * storage in step with it.
 */
export function currentFilter(): DietaryFilter {
  const value = document.documentElement.dataset.filter;
  return isDietaryFilter(value) ? value : "all";
}

export function syncFilterControls(root: ParentNode): void {
  const filter = currentFilter();
  for (const control of root.querySelectorAll<HTMLElement>(".df [data-f]")) {
    if (control.getAttribute("role") === "switch") {
      control.setAttribute("aria-checked", String(filter === "jain"));
    } else {
      control.setAttribute("aria-pressed", String(control.dataset.f === filter));
    }
  }
}

/** Wire the pills and the Jain switch; `onChange` runs after the attribute flips. */
export function wireFilter(root: HTMLElement, onChange: (filter: DietaryFilter) => void): void {
  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const control = target?.closest<HTMLElement>(".df [data-f]");
    if (!control) return;
    const requested = control.dataset.f;
    if (!isDietaryFilter(requested)) return;
    const next: DietaryFilter =
      requested === "jain" && currentFilter() === "jain" ? "all" : requested;
    document.documentElement.dataset.filter = next;
    setFilterState({ dietary: next });
    syncFilterControls(root);
    onChange(next);
  });
}
