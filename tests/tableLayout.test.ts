import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import en from "../src/i18n/locales/en.json";
import zh from "../src/i18n/locales/zh.json";
import { tableLayout } from "../src/components/NameTable/hooks/useTableColumns";
import { SkeletonRow } from "../src/components/NameTable/SkeletonRow";
import { NameCell } from "../src/components/NameTable/cells/NameCell";
import { createNameRecord } from "../src/utils/nameRecords";

it.each([
  [76, ["action", "owner", "info", "market"]],
  [75.99, ["action", "owner", "info"]],
  [65.99, ["action", "owner"]],
  [49.99, ["action"]],
  [39.99, []],
] as const)(
  "hides optional columns in priority order at %s rem",
  (width, expected) => {
    const { columns, count } = tableLayout(width, false, 15, 12);
    expect(
      Object.keys(columns).filter(
        (key) => columns[key as keyof typeof columns],
      ),
    ).toEqual(expected);
    const skeleton = renderToStaticMarkup(
      createElement(SkeletonRow, { columns }),
    );
    expect(skeleton.match(/<td/g)).toHaveLength(count);
    expect(count).toBe(4 + expected.length);
  },
);

it("leaves room for short names and scrolls only when truncating long ones is insufficient", () => {
  const compact = tableLayout(26, true, 40, 12);
  expect(compact.count).toBe(4);
  expect(compact.minWidth).toBe(23.5);
  expect(tableLayout(20, true, 40, 12).minWidth).toBe(23.5);
  expect(tableLayout(30, true, 0, 12).count).toBe(4);
  expect(tableLayout(31, true, 0, 12).columns.action).toBe(true);
});

const i18n = createInstance();
await i18n.init({
  resources: { en: { translation: en }, zh: { translation: zh } },
  lng: "en",
});

it.each([false, true])(
  "only allows ellipsis past 15 label characters (compact=%s)",
  async (compact) => {
    await i18n.changeLanguage(compact ? "zh" : "en");
    for (const length of [15, 16]) {
      const record = createNameRecord("🌐".repeat(length));
      const html = renderToStaticMarkup(
        createElement(
          I18nextProvider,
          { i18n },
          createElement(NameCell, {
            record,
            compact,
            onOpenDashboard: () => {},
          }),
        ),
      );
      expect(html).toContain("whitespace-nowrap");
      expect(html).not.toContain("overflow-x-auto");
      expect(html.includes("truncate")).toBe(length > 15);
      expect(html).toContain(record.label);
    }
  },
);
