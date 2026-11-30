"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import cover from "./cover.webp";
import css from "../mix.module.css";
import type { StageOffset } from "./engine";
import type { PropName, PropOptions } from "./props";

/**
 * The scene's place relative to the stage (1 below, 0 on stage, -1 above), read every frame so the
 * prop's entrance follows the deck exactly. Without a provider the prop enters on its own clock.
 */
export const PosterStill = createContext<number | null>(null);

export const ActivePoster = createContext(false);

export const SceneOffset = createContext<StageOffset | null>(null);

export interface StageItem {
  prop: PropName;
  /** Must be a stable reference (module constant); a new object rebuilds the scene. */
  options?: PropOptions;
  /** A smaller prop that sits over the one below it. */
  small?: boolean;
}

interface Stage3DProps {
  prop?: PropName;
  options?: PropOptions;
  /** Several props stacked top to bottom, all drawn on one canvas. Must be a module constant. */
  items?: readonly StageItem[];
}

const motionQuery = "(prefers-reduced-motion: reduce)";
const canAnimate = () => !document.hidden && !window.matchMedia(motionQuery).matches;
const serverMotion = () => false;
const inactive = () => () => {};

function subscribeMotion(update: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
  return () => {
    media.removeEventListener("change", update);
    document.removeEventListener("visibilitychange", update);
  };
}

/**
 * A transparent WebGL canvas showing one or more modelled props. Each prop gets a slot in the
 * layout; one canvas (one WebGL context) draws them all. three.js loads only when a stage mounts.
 */
export function Stage3D({ prop, options, items }: Stage3DProps) {
  const index = useContext(PosterStill);
  const active = useContext(ActivePoster);
  const watching = index !== null && active;
  const live = useSyncExternalStore(
    watching ? subscribeMotion : inactive,
    watching ? canAnimate : serverMotion,
    serverMotion,
  );

  const image =
    index === 0 || prop === "thali"
      ? cover.src
      : index === null
        ? undefined
        : `/wrapped-2026/posters/${index + 1}.webp`;
  return (
    <LiveStage
      prop={prop}
      options={options}
      items={items}
      image={image}
      enabled={index === null || (active && live)}
      priority={prop === "thali"}
    />
  );
}

function LiveStage({
  prop,
  options,
  items,
  image,
  enabled,
  priority,
}: Stage3DProps & {
  image?: string;
  enabled: boolean;
  priority: boolean;
}) {
  const list = useMemo(() => items ?? (prop ? [{ prop, options }] : []), [items, prop, options]);
  const [failed, setFailed] = useState(false);
  const rotation = useRef(0);
  const gesture = useRef<{ x: number; angle: number; dragged: boolean } | null>(null);
  const [painted, setPainted] = useState(false);
  const native = useContext(PosterStill) !== null;
  const slotsRef = useRef<Array<HTMLDivElement | null>>([]);
  const offset = useContext(SceneOffset);
  const attachCanvas = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      setFailed(false);
      let dispose: (() => void) | undefined;
      let cancelled = false;
      if (prop === "thali" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const follow = offset ?? undefined;
      void Promise.all([import("./engine"), import("./props")])
        .then(([engine, props]) => {
          if (cancelled) return;
          const views = list.flatMap((item, index) => {
            const element = slotsRef.current[index];
            return element ? [{ prop: props.buildProp(item.prop, item.options), element }] : [];
          });
          // Draw bottom to top, so a prop listed first overlaps the ones below it.
          dispose = engine.createStage(
            canvas,
            views.toReversed(),
            follow,
            () => {
              canvas.dataset.painted = "true";
              setPainted(true);
            },
            () => rotation.current,
          ).dispose;
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
      return () => {
        cancelled = true;
        setPainted(false);
        rotation.current = 0;
        gesture.current = null;
        dispose?.();
        delete canvas.dataset.painted;
      };
    },
    [list, prop, offset],
  );

  const slot = useCallback(
    (index: number) => (node: HTMLDivElement | null) => {
      slotsRef.current[index] = node;
    },
    [],
  );

  return (
    <div className={css.stages} data-stage="" data-failed={failed || undefined}>
      {list.map((item, index) => (
        <div
          key={item.prop}
          ref={slot(index)}
          className={item.small ? `${css.stage3d} ${css.stageSmall}` : css.stage3d}
        />
      ))}
      {enabled && <canvas ref={attachCanvas} />}
      {native && enabled && painted && (
        <button
          type="button"
          aria-label={prop === "chai" ? "Rotate the tea cups" : "Rotate the 3D model"}
          className={css.turnModel}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            gesture.current = { x: event.clientX, angle: rotation.current, dragged: false };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const start = gesture.current;
            if (!start || !event.isPrimary || !event.buttons) return;
            const dx = event.clientX - start.x;
            if (Math.abs(dx) > 5) start.dragged = true;
            if (start.dragged) rotation.current = start.angle + dx * 0.018;
          }}
          onPointerCancel={() => {
            gesture.current = null;
          }}
          onClick={(event) => {
            event.stopPropagation();
            if (!gesture.current?.dragged || event.detail === 0) rotation.current += Math.PI * 0.6;
            gesture.current = null;
          }}
        />
      )}
      {image && (
        <picture className={css.coverStill}>
          {native && !failed && <source media={motionQuery} srcSet={image} />}
          <img
            src={native && !failed ? undefined : image}
            loading={priority ? "eager" : "lazy"}
            alt=""
            fetchPriority={priority ? "high" : "auto"}
          />
        </picture>
      )}
    </div>
  );
}
