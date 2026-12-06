/**
 * Layout switching for the full week view. The three layouts (mobile
 * detailed, mobile compact grid, desktop transposed grid) are baked as inert
 * `<template>`s; only the active one is cloned into the live DOM.
 */
export const DESKTOP_QUERY = "(min-width: 1024px)";

export function activeLayout(root: HTMLElement): string {
  if (matchMedia(DESKTOP_QUERY).matches) return "desktop";
  return root.dataset.mode === "compact" ? "compact" : "detailed";
}

export function mountLayout(root: HTMLElement, force = false): void {
  const layout = activeLayout(root);
  if (!force && root.dataset.mounted === layout) return;
  const template = root.querySelector(`template[data-l="${layout}"]`);
  const target = root.querySelector(".fw-mount");
  if (!(template instanceof HTMLTemplateElement) || !target) return;
  target.replaceChildren(template.content.cloneNode(true));
  root.dataset.mounted = layout;
}
