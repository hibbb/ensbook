// src/pages/Home/HomeSearchSection.tsx

import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faLightbulb } from "@fortawesome/free-solid-svg-icons";
import { useTranslation } from "react-i18next";
import { Tooltip } from "../../components/ui/Tooltip";

interface HomeSearchSectionProps {
  hasContent: boolean;
  onAddNames: (input: string) => Promise<number>;
  onOpenHelp: () => void;
}

export const HomeSearchSection = ({
  hasContent,
  onAddNames,
  onOpenHelp,
}: HomeSearchSectionProps) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState("");
  const [isResolving, setIsResolving] = useState(false);
  const canSubmit = !isResolving && !!inputValue.trim();

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setIsResolving(true);
    try {
      const added = await onAddNames(inputValue);
      if (added > 0) {
        setInputValue((current) => (current === inputValue ? "" : current));
      }
    } finally {
      setIsResolving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") void handleSubmit();
  };

  return (
    <div
      className={`flex flex-col items-center transition-all duration-700 ease-in-out ${
        hasContent ? "mb-3 md:mb-4" : "flex-1 justify-center -mt-60"
      }`}
    >
      {!hasContent && (
        <h1 className="text-4xl font-sans font-regular text-text-main mb-8 tracking-tight animate-in fade-in zoom-in duration-500">
          {/* 建议在 search 下加一个 title: "Search" */}
          {/* 暂时使用 "Search" 字符串，或者添加 key */}
          <span className="text-link">Search</span> ENS
        </h1>
      )}

      <div
        className={`relative w-full transition-all duration-500 ${
          hasContent ? "max-w-none" : "max-w-2xl"
        }`}
      >
        <div className="relative group">
          <Tooltip content={t("search.help_tooltip")}>
            <button
              onClick={onOpenHelp}
              className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 flex items-center justify-center rounded-[10px] bg-gray-100 text-gray-400 hover:bg-yellow-100 hover:text-yellow-400 transition-all active:scale-95 z-10"
            >
              <FontAwesomeIcon icon={faLightbulb} size="sm" />
            </button>
          </Tooltip>
          <input
            type="text"
            className="w-full h-12 md:h-[52px] px-14 rounded-[14px] border border-gray-200 bg-white shadow-sm text-base placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-link/20 focus:border-link transition-all"
            placeholder={
              hasContent
                ? t("search.placeholder_content")
                : t("search.placeholder_empty")
            }
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
          />

          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 flex items-center justify-center rounded-[10px] bg-link text-white hover:bg-link-hover disabled:bg-gray-200 disabled:cursor-not-allowed transition-all active:scale-95"
          >
            {isResolving ? (
              <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <FontAwesomeIcon icon={faArrowRight} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
