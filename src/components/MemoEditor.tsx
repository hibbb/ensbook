// src/components/MemoEditor.tsx

import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPenToSquare,
  faCommentDots,
} from "@fortawesome/free-regular-svg-icons";
import { faCheck } from "@fortawesome/free-solid-svg-icons";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

import { updateDomainMeta } from "../services/storage/userStore";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/Popover";
import { Tooltip } from "./ui/Tooltip";
import { MAX_MEMO_LENGTH } from "../config/constants";

interface MemoEditorProps {
  label: string;
  memo: string;
  inline?: boolean;
}

export const MemoEditor = ({
  label,
  memo,
  inline = false,
}: MemoEditorProps) => {
  const { t } = useTranslation();

  const [isOpen, setIsOpen] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);

  const hasMemo = !!memo;
  const canSave = !saving && editValue.trim() !== memo.trim();

  const handleOpenChange = (open: boolean) => {
    if (open) {
      setEditValue(memo);
    }
    setIsOpen(open);
  };

  const closeEditor = () => {
    setIsOpen(false);
    if (inline) editButtonRef.current?.focus({ preventScroll: true });
  };

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const newValue = editValue.trim();

      await updateDomainMeta(label, { memo: newValue });

      closeEditor();
      toast.success(
        newValue ? t("memo.toast.updated") : t("memo.toast.deleted"),
      );
    } catch (e) {
      console.error(e);
      toast.error(t("storage.save_failed"));
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      void handleSave();
    } else if (inline && e.key === "Escape") {
      e.stopPropagation();
      if (!saving) closeEditor();
    }
  };

  const editor = (
    <>
      <div className="mb-2 flex justify-between items-center">
        <span className="text-xs font-sans font-semibold text-gray-400">
          {t("memo.edit_title")}
        </span>
        <span
          className={`text-[10px] ${
            editValue.length >= MAX_MEMO_LENGTH
              ? "text-red-400 font-semibold"
              : "text-gray-300"
          }`}
        >
          {editValue.length}/{MAX_MEMO_LENGTH}
        </span>
      </div>

      <textarea
        autoFocus
        aria-label={t("memo.edit_title")}
        disabled={saving}
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("memo.placeholder")}
        className="w-full h-24 p-2 text-sm text-text-main bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-link/20 focus:border-link resize-none font-sans font-medium"
        maxLength={MAX_MEMO_LENGTH}
      />

      <div className="flex gap-2 mt-3">
        <button
          onClick={handleSave}
          disabled={!canSave}
          className="flex-1 bg-link text-white text-xs font-semibold py-1.5 rounded-lg hover:bg-link-hover active:scale-95 transition-all flex items-center justify-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FontAwesomeIcon icon={faCheck} /> {t("common.save")}
        </button>
        <button
          onClick={closeEditor}
          disabled={saving}
          className="px-3 bg-gray-100 text-gray-500 text-xs font-semibold py-1.5 rounded-lg hover:bg-gray-200 hover:text-text-main active:scale-95 transition-all"
        >
          {t("common.cancel")}
        </button>
      </div>
    </>
  );

  if (inline) {
    return (
      <>
        <div className="mb-2 flex items-center justify-between gap-x-3">
          <h3>{t("dashboard.memo")}</h3>
          <button
            ref={editButtonRef}
            type="button"
            aria-expanded={isOpen}
            onClick={() => {
              if (saving) return;
              if (isOpen) closeEditor();
              else handleOpenChange(true);
            }}
            aria-disabled={saving}
            className="inline-flex min-h-7 shrink-0 items-center text-xs text-link hover:text-link-hover"
          >
            {t(hasMemo ? "memo.edit_title" : "memo.tooltip.add")}
          </button>
        </div>
        {isOpen ? (
          editor
        ) : (
          <p
            className={
              hasMemo
                ? "whitespace-pre-wrap [overflow-wrap:anywhere]"
                : "text-gray-500"
            }
          >
            {hasMemo ? memo : t("table.filter.no_memo")}
          </p>
        )}
      </>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <Tooltip content={hasMemo ? memo : t("memo.tooltip.add")}>
        <PopoverTrigger asChild>
          <button
            className={`flex items-center justify-center rounded-md transition-all duration-200 outline-none ml-1
              ${
                isOpen
                  ? "bg-blue-100 text-link"
                  : hasMemo
                    ? "text-link hover:text-link-hover hover:bg-white"
                    : "text-gray-300 hover:text-text-main hover:bg-gray-100"
              }
            `}
          >
            <FontAwesomeIcon
              icon={hasMemo ? faCommentDots : faPenToSquare}
              size="xs"
            />
          </button>
        </PopoverTrigger>
      </Tooltip>

      <PopoverContent align="start" side="bottom" className="w-64 p-3">
        {editor}
      </PopoverContent>
    </Popover>
  );
};
