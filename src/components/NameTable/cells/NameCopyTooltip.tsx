import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { faCheck } from "@fortawesome/free-solid-svg-icons";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";

export function NameCopyTooltip({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpened = useRef(false);
  const session = useRef(0);
  const copyHint = t("table.cell.copy_name_hint", { name });

  const cancelClose = () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };

  const changeOpen = (next: boolean) => {
    cancelClose();
    session.current += 1;
    setCopied(false);
    setOpen(next);
  };

  const scheduleClose = () => {
    cancelClose();
    // Allow the pointer to cross the gap between the name and the floating control.
    closeTimer.current = setTimeout(() => changeOpen(false), 150);
  };

  useEffect(
    () => () => {
      if (closeTimer.current !== null) clearTimeout(closeTimer.current);
      session.current += 1;
    },
    [],
  );

  const handleCopy = async () => {
    const currentSession = session.current;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(name);
      if (session.current === currentSession) setCopied(true);
      toast.success(t("common.copy_success", { label: name }));
    } catch {
      toast.error(t("common.copy_failed"));
    } finally {
      setCopying(false);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger
        asChild
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          cancelClose();
          if (!open) {
            hoverOpened.current = true;
            changeOpen(true);
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") scheduleClose();
        }}
        onClick={() => {
          hoverOpened.current = false;
        }}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          sideOffset={5}
          aria-label={copyHint}
          className="z-[9999] rounded-md bg-text-main text-xs text-white shadow-md"
          onPointerEnter={cancelClose}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") scheduleClose();
          }}
          onOpenAutoFocus={(event) => {
            if (hoverOpened.current) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            if (hoverOpened.current) event.preventDefault();
          }}
        >
          <button
            type="button"
            onClick={handleCopy}
            disabled={copying}
            aria-label={
              copied ? t("common.copy_success", { label: name }) : copyHint
            }
            className="flex items-center gap-2 rounded-md px-3 py-1.5 disabled:opacity-60"
          >
            Copy
            <FontAwesomeIcon
              icon={copied ? faCheck : faCopy}
              aria-hidden="true"
            />
          </button>
          <Popover.Arrow className="fill-text-main" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
