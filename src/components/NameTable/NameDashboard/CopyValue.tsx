import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { isAddress } from "viem";
import { ETHERSCAN_BASE_URL } from "../../../config/env";
import { useOwnerPrimaryNames } from "../../../hooks/usePrimaryNames";
import { copyText } from "../../../utils/copyText";
import { truncateAddress } from "../../../utils/format";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t("dashboard.copy", { label, value })}
      onClick={() => void copyText(value, label, t)}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded text-xs text-link hover:bg-gray-100 hover:text-link-hover"
    >
      <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
    </button>
  );
}

export function AddressValue({
  value,
  label,
  primaryName,
  cached = false,
  showCopy = true,
  showPrimaryName = true,
}: {
  value: string;
  label: string;
  primaryName?: string;
  cached?: boolean;
  showCopy?: boolean;
  showPrimaryName?: boolean;
}) {
  const names = useOwnerPrimaryNames(
    showPrimaryName ? [value] : [],
    !cached && !primaryName,
  );
  const name = showPrimaryName
    ? primaryName || names.get(value.toLowerCase())
    : undefined;
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 align-middle text-xs">
      {isAddress(value, { strict: false }) ? (
        <a
          href={`${ETHERSCAN_BASE_URL}/address/${value}`}
          target="_blank"
          rel="noopener noreferrer"
          title={name ? `${name} (${value})` : value}
          className={`truncate text-text-main/70 hover:text-link-hover hover:underline ${name ? "font-medium" : "font-mono"}`}
        >
          {name || truncateAddress(value)}
        </a>
      ) : (
        <span className="font-mono [overflow-wrap:anywhere]">{value}</span>
      )}
      {showCopy && <CopyButton value={value} label={label} />}
    </span>
  );
}
