// src/components/NameTable/cells/LookupsCell.tsx

import { useTranslation } from "react-i18next";
import { LOOKUP_LINKS } from "../../../utils/lookupProvider";
import type { NameRecord } from "../../../types/ensNames";
import { Tooltip } from "../../ui/Tooltip";

interface LookupsCellProps {
  record: NameRecord;
}

export const LookupsCell = ({ record }: LookupsCellProps) => {
  const { t } = useTranslation();

  return (
    <div className="h-12 flex items-center justify-start gap-1.5">
      {LOOKUP_LINKS.map((item) =>
        item.shouldShow(record) ? (
          <Tooltip key={item.key} content={item.getLabel(record, t)}>
            <a
              href={item.getLink(record)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-gray-100 hover:bg-white transition-all hover:scale-110 overflow-hidden border border-gray-300 opacity-45 hover:opacity-100"
            >
              <img
                src={item.icon}
                alt={item.key}
                className="size-4 object-contain rounded-md"
              />
            </a>
          </Tooltip>
        ) : (
          <span key={item.key} aria-hidden="true" className="size-6 shrink-0" />
        ),
      )}
    </div>
  );
};
