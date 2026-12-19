import { Copy } from "@/components/i18n";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function SectionHeading({
  children,
  href,
  caption,
  aside,
  titleAccessory,
  titleRole = "section",
  className = "",
}: {
  children: React.ReactNode;
  href?: string;
  caption?: React.ReactNode;
  aside?: React.ReactNode;
  titleAccessory?: React.ReactNode;
  titleRole?: "section" | "ui";
  className?: string;
}) {
  const trailing = aside ?? (href ? (
    <Link href={href} className="type-ui section-heading-more ml-auto flex min-h-11 shrink-0 items-center text-[var(--ui-muted)]">
      <Copy source={"전체보기"} />
      <ChevronRight size={16} />
    </Link>
  ) : caption ? (
    <span className="type-meta ml-auto flex items-center text-[var(--ui-muted)]"><Copy source={caption} /></span>
  ) : null);

  return (
    <div className={`mb-section-content flex items-center justify-between gap-4 ${className}`}>
      <h2 className={`${titleRole === "ui" ? "type-ui" : "type-section"} min-w-0 text-[var(--ui-ink)]`}><Copy source={children} /></h2>
      {titleAccessory}
      {trailing}
    </div>
  );
}
