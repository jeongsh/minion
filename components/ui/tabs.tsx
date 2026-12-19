import { Copy } from "@/components/i18n";
import Link from "next/link";
import type { ReactNode } from "react";

export type TabItem = {
  key: string;
  label: ReactNode;
  href: string;
  scroll?: boolean;
  prefetch?: boolean;
  disabled?: boolean;
};

function segmentedTrackClassName(compact: boolean, stretch = false) {
  return `inline-flex h-10 ${stretch ? "w-full" : "w-fit"} shrink-0 gap-0.5 bg-[var(--ui-card-bg)] ${compact ? "rounded-lg p-0.5" : "rounded-[10px] p-[3px]"}`;
}

function segmentedItemClassName(active: boolean, compact: boolean) {
  // 다크 모드의 활성 항목은 트랙보다 밝은 border 톤을 사용한다.
  return `flex h-full shrink-0 items-center whitespace-nowrap transition-colors ${compact ? "rounded-md px-3 text-sm" : "rounded-lg px-3.5 text-sm"} ${
    active
      ? "border border-[var(--ui-border)] bg-[var(--ui-surface)] font-medium text-[var(--ui-ink)] dark:bg-[var(--ui-border)]"
      : "font-medium text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
  }`;
}

export function SegmentedToggle<T extends string>({
  items,
  activeKey,
  ariaLabel,
  controlsId,
  onSelect,
}: {
  items: ReadonlyArray<{ key: T; label: string }>;
  activeKey: T;
  ariaLabel: string;
  controlsId?: string;
  onSelect: (key: T) => void;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={segmentedTrackClassName(false)}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-pressed={activeKey === item.key}
          aria-controls={controlsId}
          onClick={() => onSelect(item.key)}
          className={`${segmentedItemClassName(activeKey === item.key, false)} !text-sm !font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
        >
          <Copy source={item.label} />
        </button>
      ))}
    </div>
  );
}

/**
 * 세그먼티드 컨트롤. 회색 트랙 위에서 활성 항목만 흰 알약으로 떠오르는 iOS식 토글로,
 * 언더라인 탭과 한 줄에 나란히 놓아도 1차 내비게이션(탭)과 시각적으로 구분된다.
 * LCK 스플릿처럼 "탭 안에서 다시 범위를 좁히는" 컨트롤에 쓴다.
 */
export function SegmentedControl({
  items,
  activeKey,
  ariaLabel,
  className = "",
  compact = false,
  stretch = false,
}: {
  items: TabItem[];
  activeKey: string;
  ariaLabel: string;
  className?: string;
  compact?: boolean;
  stretch?: boolean;
}) {
  if (items.length <= 1) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={`${segmentedTrackClassName(compact, stretch)} ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;

        const itemClassName = segmentedItemClassName(isActive, compact) + (stretch ? " flex-1 justify-center" : "");
        if (item.disabled) return <span key={item.key} aria-disabled="true" className={itemClassName + " opacity-40"}><Copy source={item.label} /></span>;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            scroll={item.scroll}
            className={itemClassName}
          >
            <Copy source={item.label} />
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * 언더라인 탭. 팬 페이지 채널 내비와 같은 언어(Pretendard + 3px 언더라인)로, 화면의 주
 * 콘텐츠를 바꾸는 1차 내비게이션(순위/대진표/POM)에 쓴다.
 */
export function UnderlineNav({
  items,
  activeKey,
  ariaLabel,
  className = "",
  bordered = true,
  activeTone = "accent",
  compact = false,
  spread = false,
}: {
  items: TabItem[];
  activeKey: string;
  ariaLabel: string;
  className?: string;
  /** 스플릿 칩 등과 한 줄에 합쳐 쓸 때는 바깥 래퍼가 트랙 보더를 그리므로 끈다. */
  bordered?: boolean;
  /** 승패 상태색과 내비게이션 활성색을 분리해야 하는 화면에서는 ink를 쓴다. */
  activeTone?: "accent" | "ink";
  compact?: boolean;
  /** Header navigation: equal-width links with a label-width active indicator. */
  spread?: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={`tab-scroll flex max-w-full shrink-0 overflow-x-auto ${spread ? "h-11 items-stretch gap-0 px-2" : `h-10 items-center ${compact ? "gap-4 sm:gap-5" : "gap-5 sm:gap-7"}`} ${
        bordered ? "border-b border-[var(--ui-border)]" : ""
      } ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;

        return (
          <Link
            key={item.key}
            href={item.href}
            scroll={item.scroll}
            prefetch={item.prefetch}
            aria-current={isActive ? "page" : undefined}
            className={`flex h-full items-center justify-center whitespace-nowrap font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${spread ? "min-w-max flex-1 px-1 text-[15px]" : `shrink-0 ${compact ? "border-b-2 text-[14px]" : "border-b-[3px] text-[16px]"}`} ${
              isActive
                ? spread
                  ? activeTone === "ink" ? "text-[var(--ui-ink)]" : "text-[var(--accent)]"
                  : activeTone === "ink"
                  ? "border-[var(--ui-ink)] text-[var(--ui-ink)]"
                  : "border-[var(--accent)] text-[var(--ui-ink)]"
                : "border-transparent text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
            }`}
          >
            {spread ? <span className={`relative flex h-full items-center ${isActive ? "after:absolute after:-inset-x-1 after:bottom-0 after:h-[3px] after:rounded-full after:bg-current" : ""}`}><Copy source={item.label} /></span> : <Copy source={item.label} />}
          </Link>
        );
      })}
    </nav>
  );
}
