"use client";

import { useCallback, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { CompactDish } from "../../types";
import styles from "../wrapped2026.module.css";

interface DishSearchModalProps {
  dishes: CompactDish[];
  onClose: () => void;
}

const QUICK_CHIPS = [
  "Ice Cream",
  "Biryani",
  "Bread Pul",
  "Focaccia",
  "Paneer",
  "Sugarcane",
  "Boost",
  "Jalebi",
  "Mackerel",
];

export function DishSearchModal({ dishes, onClose }: DishSearchModalProps) {
  const [query, setQuery] = useState<string>("");

  const handleInput = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(event.currentTarget.value);
  }, []);

  const handleChip = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    const next = event.currentTarget.dataset.query ?? "";
    setQuery(next);
  }, []);

  const { results, totalHits } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return { results: dishes.slice(0, 15), totalHits: dishes.length };
    }
    const terms = q.split(/\s+/).filter(Boolean);
    const matched = dishes.filter((item) => {
      const hay = item.n.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    const sum = matched.reduce((acc, item) => acc + item.c, 0);
    return { results: matched.slice(0, 20), totalHits: sum };
  }, [dishes, query]);

  return (
    <div className={styles.modalBackdrop}>
      <button
        type="button"
        onClick={onClose}
        className={styles.modalDismiss}
        aria-label="Close dish search"
      />
      <dialog open className={styles.modalSheet} aria-label="Search all 2026 Food Court 2 dishes">
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            Search 2026&apos;s {dishes.length.toLocaleString()} dishes
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={styles.hudBtn}
            aria-label="Close dish search"
          >
            <X size={15} aria-hidden="true" />
            Close
          </button>
        </div>

        <div className={styles.modalInputWrap}>
          <Search size={16} className={styles.modalSearchIcon} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={handleInput}
            placeholder="Try paneer, biryani, bread pul, focaccia, sip-up..."
            aria-label="Search dish name"
            className={styles.modalInput}
          />
        </div>

        <div className={styles.chipCloud}>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              data-query={chip}
              onClick={handleChip}
              className={styles.hudBtn}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className={styles.modalDishMeta}>
          {query.trim()
            ? `${totalHits.toLocaleString()} total appearances matching "${query.trim()}"`
            : "Showing the 15 most frequent items of 2026"}
        </div>

        <div className={styles.modalResults}>
          {results.length === 0 ? (
            <div className={styles.modalRow}>
              <span className={styles.modalDishName}>
                Zero hits. Either it never existed in 2026 or FC2 invented a new spelling for it.
              </span>
            </div>
          ) : (
            results.map((dish) => (
              <div key={dish.n} className={styles.modalRow}>
                <div>
                  <div className={styles.modalDishName}>{dish.n}</div>
                  <div className={styles.modalDishMeta}>
                    {dish.d} {dish.m} / {dish.f} to {dish.l}
                  </div>
                </div>
                <span className={styles.modalDishCount}>{dish.c}x</span>
              </div>
            ))
          )}
        </div>
      </dialog>
    </div>
  );
}
