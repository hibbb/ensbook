import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { estimatePremiumUsd } from "../src/utils/ens";
import { formatPremiumUsd } from "../src/utils/format";
import { PREMIUM_PERIOD_DURATION } from "../src/config/constants";
import { createNameRecord } from "../src/utils/nameRecords";
import { StatusCell } from "../src/components/NameTable/cells/StatusCell";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../src/components/ui/Tooltip", () => ({
  Tooltip: ({
    children,
    content,
  }: {
    children: ReactNode;
    content: ReactNode;
  }) => createElement("div", null, children, content),
}));

const releaseTime = 2_000_000_000;

it("preserves the USD decay curve and uses the supplied table time", () => {
  const offset = 47.6837158203125;
  expect(estimatePremiumUsd(releaseTime, releaseTime)).toBe(
    100_000_000 - offset,
  );
  expect(estimatePremiumUsd(releaseTime, releaseTime + 86400)).toBe(
    50_000_000 - offset,
  );
  expect(estimatePremiumUsd(releaseTime, releaseTime + 20 * 86400)).toBeCloseTo(
    47.6837158203125,
  );
  expect(
    estimatePremiumUsd(releaseTime, releaseTime + PREMIUM_PERIOD_DURATION),
  ).toBe(0);
  expect(
    estimatePremiumUsd(releaseTime, releaseTime + PREMIUM_PERIOD_DURATION + 1),
  ).toBe(0);
});

it("rejects missing, invalid or future timestamps without inventing a zero price", () => {
  for (const invalid of [0, -1, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    expect(estimatePremiumUsd(invalid, releaseTime)).toBeNull();
    expect(estimatePremiumUsd(releaseTime, invalid)).toBeNull();
  }
  expect(estimatePremiumUsd(releaseTime, releaseTime - 1)).toBeNull();
});

it("formats USD estimates without rounding a positive sub-cent premium to zero", () => {
  expect(formatPremiumUsd(123.456)).toBe("≈$123.46");
  expect(formatPremiumUsd(1_234_567.89)).toBe("≈$1,234,567.89");
  expect(formatPremiumUsd(0)).toBe("≈$0.00");
  expect(formatPremiumUsd(0.01)).toBe("≈$0.01");
  expect(formatPremiumUsd(0.009999)).toBe("<$0.01");
  expect(formatPremiumUsd(999.99, true)).toBe("≈$999.99");
  expect(formatPremiumUsd(1000, true)).toBe("≈$1K");
  expect(formatPremiumUsd(12_345, true)).toBe("≈$12.3K");
  expect(formatPremiumUsd(1_234_567.89, true)).toBe("≈$1.23M");
  expect(formatPremiumUsd(99_999_952.32, true)).toBe("≈$100M");
  expect(formatPremiumUsd(0.009999, true)).toBe("<$0.01");
  const nearEnd = estimatePremiumUsd(
    releaseTime,
    releaseTime + PREMIUM_PERIOD_DURATION - 1,
  );
  expect(nearEnd).toBeGreaterThan(0);
  expect(formatPremiumUsd(nearEnd)).toBe("<$0.01");
  for (const invalid of [null, NaN, Infinity, -1]) {
    expect(formatPremiumUsd(invalid)).toBe("-");
  }
});

it.each(["v1", "v2"] as const)(
  "renders a %s premium immediately without a query provider",
  (protocol) => {
    const html = renderToStaticMarkup(
      createElement(StatusCell, {
        record: {
          ...createNameRecord("alpha", "rpc"),
          protocol,
          status: "Premium",
          releaseTime,
        },
        now: releaseTime + 86400,
      }),
    );
    expect(html).toContain("≈$49,999,952.32");
    expect(html).toContain('<span class="font-mono">≈$50M</span>');
    expect(html).toContain("20D");
    expect(html).toContain("table.cell.premium_estimate");
    expect(html).not.toContain("Ξ");
  },
);

it.each(["Active", "Grace", "Unknown"] as const)(
  "keeps %s status rendering separate from premium prices",
  (status) => {
    const html = renderToStaticMarkup(
      createElement(StatusCell, {
        record: {
          ...createNameRecord("alpha", "rpc"),
          status,
          expiryTime: releaseTime + 86400,
          releaseTime: releaseTime + 90 * 86400,
        },
        now: releaseTime,
      }),
    );
    expect(html).toContain(
      status === "Unknown"
        ? "common.unknown"
        : `status.${status.toLowerCase()}`,
    );
    expect(html).not.toContain("≈$");
    expect(html).not.toContain("table.cell.premium_estimate");
  },
);

it("renders a placeholder safely when a premium row has invalid timestamps", () => {
  for (const release of [0, NaN, Infinity]) {
    const html = renderToStaticMarkup(
      createElement(StatusCell, {
        record: {
          ...createNameRecord("alpha", "rpc"),
          status: "Premium",
          releaseTime: release,
        },
        now: releaseTime,
      }),
    );
    expect(html).toContain('class="font-mono">-</span>');
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("Infinity");
    expect(html).not.toContain("≈$");
  }
});
