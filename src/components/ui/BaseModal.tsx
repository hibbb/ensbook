// src/components/ui/BaseModal.tsx

import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?:
    | "max-w-sm"
    | "max-w-md"
    | "max-w-lg"
    | "max-w-xl"
    | "max-w-2xl"
    | "max-w-3xl"
    | "max-w-4xl"
    | "max-w-6xl";
  showCloseButton?: boolean;
  zIndex?: number;
  closeOnOverlayClick?: boolean; // 是否允许点击遮罩关闭
  closeOnEsc?: boolean; // 是否允许按 ESC 关闭
  fullScreenOnMobile?: boolean;
  closeLabel?: string;
  ariaLabel?: string;
  returnFocusTo?: HTMLElement;
  fallbackFocusRef?: React.RefObject<HTMLElement>;
}

export const BaseModal = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = "max-w-sm",
  showCloseButton = true,
  zIndex = 100,
  // 默认值为 true，保持原有行为
  closeOnOverlayClick = true,
  closeOnEsc = true,
  fullScreenOnMobile = false,
  closeLabel = "Close modal",
  ariaLabel,
  returnFocusTo,
  fallbackFocusRef,
}: BaseModalProps) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const { style } = document.body;
    const overflow = style.overflow;
    if (!returnFocusTo) {
      style.overflow = "hidden";
      return () => {
        style.overflow = overflow;
      };
    }

    // Fix the page in place so focusing a control in a long mobile dialog
    // cannot scroll the background along with the dialog body.
    const { scrollX, scrollY } = window;
    const openedAt = window.location.href;
    const { position, top, left, right } = style;
    style.overflow = "hidden";
    style.position = "fixed";
    style.top = `-${scrollY}px`;
    style.left = `-${scrollX}px`;
    style.right = "0";
    return () => {
      Object.assign(style, { overflow, position, top, left, right });
      window.setTimeout(() => {
        if (window.location.href === openedAt && style.position === position) {
          window.scrollTo(scrollX, scrollY);
        }
      });
    };
  }, [isOpen, returnFocusTo]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !returnFocusTo || !dialog) return;

    const fallbackFocus = fallbackFocusRef?.current;
    const background = returnFocusTo.closest<HTMLElement>(
      "[data-modal-background]",
    );
    const wasInert = background?.inert;
    if (background) background.inert = true;

    const focusTitle = () =>
      (titleRef.current ?? dialog).focus({ preventScroll: true });
    focusTitle();

    const containFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target))
        focusTitle();
    };
    const wrapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const controls = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "a[href], button, input, select, textarea, [tabindex]",
        ),
      ).filter(
        (el) =>
          el.tabIndex >= 0 &&
          !el.matches(":disabled") &&
          el.getClientRects().length > 0 &&
          window.getComputedStyle(el).visibility === "visible",
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      const active = document.activeElement;
      if (!first) {
        event.preventDefault();
        focusTitle();
      } else if (
        !(active instanceof HTMLElement) ||
        !controls.includes(active) ||
        active === (event.shiftKey ? first : last)
      ) {
        event.preventDefault();
        const next = event.shiftKey ? last : first;
        next.focus({ preventScroll: true });
        const scrollArea = contentRef.current;
        if (scrollArea?.contains(next)) {
          const area = scrollArea.getBoundingClientRect();
          const item = next.getBoundingClientRect();
          if (item.top < area.top) scrollArea.scrollTop += item.top - area.top;
          else if (item.bottom > area.bottom)
            scrollArea.scrollTop += item.bottom - area.bottom;
        }
      }
    };
    document.addEventListener("focusin", containFocus);
    dialog.addEventListener("keydown", wrapTab);
    return () => {
      document.removeEventListener("focusin", containFocus);
      dialog.removeEventListener("keydown", wrapTab);
      if (background) background.inert = wasInert ?? false;
      const target = returnFocusTo.isConnected ? returnFocusTo : fallbackFocus;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [isOpen, returnFocusTo, fallbackFocusRef]);

  // 2. 键盘交互 (ESC)
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      // 增加判断：只有当 closeOnEsc 为 true 时才响应
      if (e.key === "Escape" && isOpen && closeOnEsc) {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener("keydown", handleEsc);
    }
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, closeOnEsc]); // 添加依赖

  if (typeof document === "undefined" || !isOpen) return null;

  return createPortal(
    <div
      ref={dialogRef}
      className={`fixed inset-0 flex items-center justify-center transition-all ${fullScreenOnMobile ? "p-0 sm:p-4" : "p-4"}`}
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={title && !ariaLabel ? titleId : undefined}
      tabIndex={returnFocusTo ? -1 : undefined}
    >
      {/* 背景遮罩 */}
      <div
        className="absolute inset-0 bg-text-main/20 backdrop-blur-sm animate-in fade-in duration-200"
        // 修改点击事件：只有允许点击关闭时才触发 onClose
        onClick={() => {
          if (closeOnOverlayClick) onClose();
        }}
        aria-hidden="true"
      />

      {/* 模态框容器 */}
      <div
        className={`
          relative w-full ${maxWidth} bg-white rounded-xl shadow-2xl overflow-hidden
          animate-in zoom-in-95 fade-in duration-200 border border-gray-100/50
          flex flex-col max-h-[90vh]
          ${fullScreenOnMobile ? "max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:rounded-none max-sm:border-0" : ""}
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        {(title || showCloseButton) && (
          <div
            className={`flex items-center justify-between border-b border-gray-100 shrink-0 z-10 ${fullScreenOnMobile ? "bg-gray-50 px-4 py-2.5 md:px-6 md:py-4" : "bg-white px-6 py-5"}`}
          >
            <div
              id={titleId}
              ref={titleRef}
              tabIndex={returnFocusTo ? -1 : undefined}
              className="flex min-w-0 items-center gap-2 font-sans text-lg font-semibold text-text-main outline-none"
            >
              {title}
            </div>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className={`shrink-0 text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-50 outline-none focus:ring-2 focus:ring-gray-200 ${fullScreenOnMobile ? "max-sm:size-11" : ""}`}
                aria-label={closeLabel}
              >
                <FontAwesomeIcon icon={faXmark} size="lg" />
              </button>
            )}
          </div>
        )}

        {/* 内容区域 */}
        <div
          ref={contentRef}
          className={`min-h-0 overflow-y-auto custom-scrollbar ${fullScreenOnMobile ? "overscroll-y-contain max-sm:pb-[env(safe-area-inset-bottom)]" : ""}`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
};
