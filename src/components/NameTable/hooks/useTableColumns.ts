import { useLayoutEffect, useRef, useState } from "react";
import type { NameRecord } from "../../../types/ensNames";

export const FULL_LABEL_MAX_LENGTH = 15;

// Widths in rem, shared with the colgroup. Restore columns in reverse hiding order.
export const widths = { action: 7, owner: 10, info: 16, market: 10 };
export type Columns = Record<keyof typeof widths, boolean>;

export function tableLayout(
  available: number,
  compact: boolean,
  fullName: number,
  protectedName: number,
) {
  const control = compact ? 2.25 : 3.5;
  const status = compact ? 7 : 11;
  const core = control * 2 + status;
  const minName = Math.max(compact ? 8 : 9, protectedName);
  let required = core + Math.max(minName, fullName);
  const columns: Columns = {
    action: false,
    owner: false,
    info: false,
    market: false,
  };
  let count = 4;
  for (const key of Object.keys(widths) as (keyof Columns)[]) {
    required += widths[key];
    if (required > available) break;
    columns[key] = true;
    count++;
  }
  return { columns, count, control, status, minWidth: core + minName };
}

export function useTableColumns(
  records: NameRecord[],
  compact: boolean,
  showTags?: boolean,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState(() => tableLayout(0, compact, 0, 0));
  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const cells = Array.from(
      root.querySelectorAll<HTMLElement>("[data-name-cell]"),
      (cell) => ({
        cell,
        label: cell.querySelector<HTMLElement>("[data-long-label]"),
      }),
    );
    const measure = () => {
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      let full = 0;
      let protectedWidth = 0;
      for (const { cell, label } of cells) {
        const width = cell.getBoundingClientRect().width;
        // Recover the text hidden by ellipsis without resizing the live table.
        if (label?.parentElement) {
          const natural = label.getBoundingClientRect().width;
          const visible = label.parentElement.getBoundingClientRect().width;
          full = Math.max(full, width + Math.max(0, natural - visible));
        } else {
          protectedWidth = Math.max(protectedWidth, width);
        }
      }
      const next = tableLayout(
        Math.floor(root.getBoundingClientRect().width) / rem,
        compact,
        Math.ceil(full) / rem,
        Math.ceil(protectedWidth) / rem,
      );
      setLayout((prev) =>
        prev.count === next.count &&
        prev.minWidth === next.minWidth &&
        prev.control === next.control
          ? prev
          : next,
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    if (observer) {
      observer.observe(root);
      cells.forEach(({ cell }) => observer.observe(cell));
    } else {
      window.addEventListener("resize", measure);
    }
    // A font change can affect the full text without resizing a truncated cell.
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [records, compact, showTags]);
  return { ...layout, viewport };
}
