import { normalize } from "viem/ens";

/** ENS registrar prices count Unicode code points in the normalized label. */
export const labelLength = (label: string) => Array.from(label).length;

export function canonicalLabel(input: string): string {
  const label = normalize(input.trim()).replace(/\.eth$/, "");
  if (!label || label.includes(".")) throw new Error("Invalid .eth label");
  return label;
}

export function tryCanonicalLabel(input: string): string | null {
  try {
    return canonicalLabel(input);
  } catch {
    return null;
  }
}
