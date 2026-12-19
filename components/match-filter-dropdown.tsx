"use client";

import { useCopy } from "@/components/i18n";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { formControlClassName } from "@/components/ui/input";
import { ControlledDialog, dialogBodyClassName, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";

export type FilterOption = { value: string; label: string; icon?: ReactNode; indicator?: ReactNode; keywords?: string[] };

const sheetRowClasses = {
  check: "min-h-12 px-3.5 text-sm",
  highlight: "min-h-11 px-3 text-sm",
  category: "min-h-11 px-3.5 text-[15px]",
};

const selectedSheetRowClasses = {
  check: "text-accent",
  highlight: "bg-[var(--ui-card-bg)] text-[var(--ui-ink)]",
  category: "bg-[var(--ui-surface-muted)] font-bold text-[var(--ui-ink)]",
};

function normalizeSearch(value: string) {
  return value.toLowerCase().replace(/[\s.\-_]/g, "");
}

export function FilterDropdown({
  ariaLabel,
  appearance = "default",
  options,
  selected,
  onSelect,
  variant = "list",
  disabled = false,
  rootClassName = "",
  iconOnly = false,
  triggerIcon,
  triggerClassName = "",
  placeholder = "-",
  matchTriggerWidth = false,
  searchable = false,
  searchPlaceholder = "검색",
  mobileSheet,
}: {
  ariaLabel: string;
  appearance?: "default" | "plain";
  options: FilterOption[];
  selected: string;
  onSelect: (value: string) => void;
  variant?: "list" | "grid";
  disabled?: boolean;
  rootClassName?: string;
  iconOnly?: boolean;
  triggerIcon?: ReactNode;
  triggerClassName?: string;
  triggerTypography?: "default" | "ui";
  placeholder?: string;
  matchTriggerWidth?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  mobileSheet?: { title: string; rows: "check" | "highlight" | "category" };
}) {
  const copyText = useCopy();
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [parentDialog, setParentDialog] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const popupId = useId();
  const initialFocus = useRef<"selected" | "last">("selected");
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({ position: "fixed" });
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (!open || sheet) return;
    const popup = popupRef.current;
    if (popup?.hasAttribute("popover") && !popup.matches(":popover-open")) popup.showPopover?.();
    if (searchable) {
      searchRef.current?.focus({ preventScroll: true });
      return;
    }
    const items = popupRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]:not([disabled])');
    const selectedItem = popupRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]:not([disabled])');
    const target = initialFocus.current === "last" ? items?.[items.length - 1] : selectedItem ?? items?.[0];
    target?.focus({ preventScroll: true });
  }, [open, searchable, sheet]);

  useEffect(() => {
    if (!open || sheet) {
      return;
    }

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !popupRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, sheet]);

  const selectedOption = options.find((option) => option.value === selected);
  const triggerLabel = mobileSheet?.rows === "category" && !selected ? placeholder : selectedOption?.label ?? placeholder;
  const selectedIcon = triggerIcon ?? selectedOption?.icon;
  const searchKey = searchable ? normalizeSearch(query) : "";
  const visibleOptions = searchKey
    ? options.filter((option) => [copyText(option.label), option.label, option.value, ...(option.keywords ?? [])].some((text) => normalizeSearch(text).includes(searchKey)))
    : options;

  useLayoutEffect(() => {
    if (!open || sheet || !triggerRef.current) return;

    function updatePosition() {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const width = matchTriggerWidth ? rect.width : variant === "grid" ? 224 : Math.max(176, rect.width);
      const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
      const below = window.innerHeight - rect.bottom - 20;
      const above = rect.top - 20;
      const naturalHeight = Math.min(popupRef.current?.scrollHeight ?? 0, window.innerHeight * 0.7, 448);
      const openAbove = below < naturalHeight && above > below;
      setPopupStyle({
        position: "fixed",
        left,
        top: openAbove ? undefined : rect.bottom + 8,
        bottom: openAbove ? window.innerHeight - rect.top + 8 : undefined,
        maxHeight: Math.min(window.innerHeight * 0.7, 448, Math.max(0, openAbove ? above : below)),
        width,
      });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, sheet, variant, matchTriggerWidth]);

  function choose(value: string) {
    if (disabled) return;
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
    onSelect(value);
  }

  function onOptionKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      if (sheet) return;
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }
    const items = Array.from(popupRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]:not([disabled])') ?? []);
    if (event.target === searchRef.current) {
      if (event.key === "Enter") {
        event.preventDefault();
        items[0]?.click();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        items[0]?.focus();
      }
      return;
    }
    if (searchable && event.key === "ArrowUp" && items.indexOf(document.activeElement as HTMLButtonElement) === 0) {
      event.preventDefault();
      searchRef.current?.focus();
      return;
    }
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = variant === "grid" ? 3 : 1;
    const offsets: Record<string, number> = { ArrowDown: step, ArrowUp: -step, ArrowRight: 1, ArrowLeft: -1 };
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key in offsets) next = Math.max(0, Math.min(items.length - 1, index + offsets[event.key]));
    else return;
    event.preventDefault();
    items[next]?.focus();
  }

  function openOptions() {
    setSheet(Boolean(mobileSheet && window.matchMedia("(width < 640px)").matches));
    setParentDialog(triggerRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null);
    setQuery("");
    setOpen(true);
  }

  return (
    <div className={`relative shrink-0 ${rootClassName}`} ref={ref}>
      <button
        type="button"
        ref={triggerRef}
        aria-haspopup={sheet ? "dialog" : "listbox"}
        aria-expanded={open}
        aria-label={copyText(ariaLabel)}
        aria-controls={open ? popupId : undefined}
        disabled={disabled}
        onClick={() => {
          initialFocus.current = "selected";
          if (open) setOpen(false);
          else openOptions();
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          initialFocus.current = event.key === "ArrowUp" ? "last" : "selected";
          if (!open) openOptions();
        }}
        className={`inline-flex shrink-0 items-center whitespace-nowrap text-sm font-medium text-[var(--ui-ink)] disabled:cursor-wait disabled:opacity-60 ${appearance === "plain" ? "h-10 gap-1.5 rounded-lg px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-accent" : `${formControlClassName} justify-between gap-2 px-3`} ${triggerClassName}`}
      >
        {selectedIcon ? <span aria-hidden="true" className="flex shrink-0 items-center">{selectedIcon}</span> : null}
        {!iconOnly && (
          <>
            <span className="min-w-0 truncate">{copyText(triggerLabel)}</span>
            {selectedOption?.indicator}
            <Chevron open={open} />
          </>
        )}
      </button>

      {open && sheet && mobileSheet ? (
        <ControlledDialog open onClose={() => setOpen(false)} labelledBy={`${popupId}-title`}>
          <DialogSheetHeader onClose={() => setOpen(false)} title={mobileSheet.title} titleId={`${popupId}-title`} />
          <div ref={popupRef} id={popupId} role="listbox" aria-label={copyText(ariaLabel)} onKeyDown={onOptionKeyDown} className={`${dialogBodyClassName} ${mobileSheet.rows === "check" ? "" : "space-y-1"}`}>
            {options.map((option) => {
              const active = option.value === selected;
              const rows = mobileSheet.rows;
              return (
                <button key={option.value} type="button" role="option" aria-selected={active} onClick={() => choose(option.value)}
                  className={`flex w-full items-center justify-between rounded-[10px] text-left hover:bg-[var(--ui-card-hover)] focus-visible:outline-offset-[-2px] ${sheetRowClasses[rows]} ${active ? selectedSheetRowClasses[rows] : "text-[var(--ui-text)]"} ${active && rows === "category" ? "" : "font-medium"}`}>
                  <span>{copyText(option.label)}</span>
                  {rows === "check" && active ? <CheckIcon /> : null}
                </button>
              );
            })}
          </div>
        </ControlledDialog>
      ) : open && typeof document !== "undefined" ? createPortal(
        <div
          ref={popupRef}
          popover={parentDialog && typeof HTMLElement.prototype.showPopover === "function" ? "manual" : undefined}
          id={popupId}
          role="listbox"
          aria-label={copyText(ariaLabel)}
          style={popupStyle}
          onKeyDown={onOptionKeyDown}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget) && !ref.current?.contains(event.relatedTarget)) setOpen(false);
          }}
          className="inset-auto z-[1100] m-0 max-h-[min(70vh,28rem)] overflow-y-auto rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1.5 shadow-lg"
        >
          {searchable ? (
            <div className="sticky -top-1.5 z-10 -mx-1.5 -mt-1.5 mb-1 bg-[var(--ui-surface)] p-1.5">
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copyText(searchPlaceholder)}
                aria-label={[copyText(ariaLabel), copyText("검색")].join(" ")}
                autoComplete="off"
                className={`${formControlClassName} w-full min-w-0 px-3 text-sm font-normal text-[var(--ui-ink)] placeholder:text-[var(--ui-muted)]`}
              />
            </div>
          ) : null}
          {searchable && !visibleOptions.length ? (
            <p className="px-3 py-2.5 text-sm font-normal text-[var(--ui-muted)]">{copyText("검색 결과가 없습니다.")}</p>
          ) : null}
          {variant === "grid" ? (
            <div className="grid grid-cols-3 gap-1">
              {visibleOptions.map((option) => {
                const isSelected = option.value === selected;

                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={disabled}
                    role="option"
                    tabIndex={-1}
                    aria-selected={isSelected}
                    onClick={() => choose(option.value)}
                    className={`rounded-lg px-2 py-2.5 text-sm font-medium transition ${
                      isSelected
                        ? "bg-[var(--ui-surface-muted)] text-[var(--ui-ink)]"
                        : "text-[var(--ui-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-ink)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {option.icon ? <span aria-hidden="true" className="flex shrink-0 items-center">{option.icon}</span> : null}
                      {copyText(option.label)}
                      {option.indicator}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            visibleOptions.map((option) => {
              const isSelected = option.value === selected;

              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={disabled}
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  onClick={() => choose(option.value)}
                  className={`flex w-full items-center justify-between rounded-lg py-2.5 text-left text-sm font-medium transition ${matchTriggerWidth ? "gap-1 whitespace-nowrap px-1" : "gap-3 px-3"} ${
                    isSelected
                      ? "bg-[var(--ui-surface-muted)] text-[var(--ui-ink)]"
                      : "text-[var(--ui-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-ink)]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {option.icon ? <span aria-hidden="true" className="flex shrink-0 items-center">{option.icon}</span> : null}
                    {copyText(option.label)}
                    {option.indicator}
                  </span>
                  {isSelected ? <CheckIcon /> : null}
                </button>
              );
            })
          )}
        </div>,
        parentDialog ?? document.body,
      ) : null}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 text-[var(--ui-muted)] transition-transform ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
