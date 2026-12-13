import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { isAddress } from "viem";
import { ETHERSCAN_BASE_URL } from "../../../config/env";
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
}: {
  value: string;
  label: string;
}) {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 align-middle text-xs">
      {isAddress(value, { strict: false }) ? (
        <a
          href={`${ETHERSCAN_BASE_URL}/address/${value}`}
          target="_blank"
          rel="noopener noreferrer"
          title={value}
          className="truncate font-mono text-text-main/70 hover:text-link-hover hover:underline"
        >
          {truncateAddress(value)}
        </a>
      ) : (
        <span className="font-mono [overflow-wrap:anywhere]">{value}</span>
      )}
      <CopyButton value={value} label={label} />
    </span>
  );
}
