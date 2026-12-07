/**
 * Behavior for the dotted-underline inline dropdown rendered by
 * `inlineSelect()`: toggle on click, close on outside click / Escape / Tab,
 * and arrow-key navigation between options. Options are delegated, so the
 * list can be re-rendered (a newer week) without re-wiring.
 */
export function wireSelect(root: HTMLElement, onChange: (value: string) => void): void {
  const trigger = root.querySelector<HTMLButtonElement>(".isel-btn");
  const menu = root.querySelector<HTMLElement>(".isel-menu");
  if (!trigger || !menu) return;
  const triggerEl = trigger;
  const menuEl = menu;

  const options = () => [...menuEl.querySelectorAll<HTMLButtonElement>("[data-v]")];

  function onOutside(event: MouseEvent) {
    if (!(event.target instanceof Node) || !root.contains(event.target)) close(false);
  }

  function open(focusOption: boolean) {
    menuEl.hidden = false;
    triggerEl.setAttribute("aria-expanded", "true");
    document.addEventListener("click", onOutside);
    if (focusOption) {
      const all = options();
      (all.find((option) => option.getAttribute("aria-selected") === "true") ?? all[0])?.focus();
    }
  }

  function close(focusTrigger: boolean) {
    if (menuEl.hidden) return;
    menuEl.hidden = true;
    triggerEl.setAttribute("aria-expanded", "false");
    document.removeEventListener("click", onOutside);
    if (focusTrigger) triggerEl.focus();
  }

  triggerEl.addEventListener("click", (event) => {
    event.preventDefault();
    // `detail === 0` means the click came from the keyboard (Enter / Space).
    if (menuEl.hidden) open(event.detail === 0);
    else close(false);
  });

  triggerEl.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open(true);
    }
  });

  menuEl.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const option = target?.closest<HTMLButtonElement>("[data-v]");
    if (!option?.dataset.v) return;
    event.preventDefault();
    close(true);
    onChange(option.dataset.v);
  });

  menuEl.addEventListener("keydown", (event) => {
    const all = options();
    const index = all.findIndex((option) => option === document.activeElement);
    let next = -1;
    if (event.key === "ArrowDown") next = Math.min(all.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = all.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    } else if (event.key === "Tab") {
      close(false);
      return;
    }
    if (next >= 0) {
      event.preventDefault();
      all[next]?.focus();
    }
  });
}
