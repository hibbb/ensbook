import {
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

export function useTableMenuPosition(
  isOpen: boolean,
  triggerRef: RefObject<HTMLDivElement>,
  menuRef: RefObject<HTMLDivElement>,
  align: "start" | "end" = "end",
) {
  const [position, setPosition] = useState<CSSProperties>({
    visibility: "hidden",
  });

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!isOpen || !trigger || !menu) return;

    const placeMenu = () => {
      const gap = 8;
      const rect = trigger.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const width = menu.offsetWidth;
      const preferredLeft = align === "end" ? rect.right - width : rect.left;
      const left = Math.max(
        gap,
        Math.min(preferredLeft, clientWidth - width - gap),
      );
      const below = clientHeight - rect.bottom - gap * 2;
      const above = rect.top - gap * 2;
      const maxHeight = clientHeight * 0.6;
      const placeAbove =
        below < Math.min(menu.scrollHeight, maxHeight) && above > below;

      setPosition({
        left,
        top: placeAbove ? undefined : rect.bottom + gap,
        bottom: placeAbove ? clientHeight - rect.top + gap : undefined,
        maxHeight: Math.max(0, Math.min(maxHeight, placeAbove ? above : below)),
      });
    };

    placeMenu();
    window.addEventListener("resize", placeMenu);
    return () => window.removeEventListener("resize", placeMenu);
  }, [isOpen, triggerRef, menuRef, align]);

  return position;
}
