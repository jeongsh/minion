import { useCopy } from "@/components/use-copy";
import { Copy } from "@/components/i18n";
import Link from "next/link";

type MiniconTab = "catalog" | "mine" | "apply";

const tabs: Array<{ id: MiniconTab; href: string; label: string }> = [
  { id: "catalog", href: "/minicons", label: "전체 미니콘" },
  { id: "mine", href: "/me/minicons", label: "내 미니콘" },
  { id: "apply", href: "/minicons/apply", label: "미니콘 신청" },
];

export function MiniconTabs({ active }: { active: MiniconTab }) {
  const copyText = useCopy();
  return (
    <nav
      aria-label={copyText("미니콘 메뉴")}
      className="mt-3 grid h-10 grid-cols-3 gap-0.5 rounded-[10px] bg-[var(--ui-card-bg)] p-[3px]"
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        const className = `flex h-full min-w-0 items-center justify-center truncate rounded-lg border px-2 text-[14px] font-medium transition-colors ${
          selected
            ? "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-ink)] dark:bg-[var(--ui-border)]"
            : "border-transparent text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
        }`;

        return selected ? (
          <span key={tab.id} aria-current="page" className={className}>
            <Copy source={tab.label} />
          </span>
        ) : (
          <Link key={tab.id} href={tab.href} className={className}>
            <Copy source={tab.label} />
          </Link>
        );
      })}
    </nav>
  );
}
