import { Copy } from "@/components/i18n";
export function SectionHeader({
  eyebrow,
  title,
}: {
  eyebrow?: string;
  title: string;
}) {
  const visibleEyebrow = eyebrow && !/[A-Za-z]/.test(eyebrow) ? eyebrow : null;

  return (
    <div className="max-w-3xl">
      {visibleEyebrow ? (
        <p className="text-sm font-semibold text-accent">{visibleEyebrow}</p>
      ) : null}
      <h1 className="home-section-title mt-2 text-[length:var(--ui-title-size)] tracking-normal md:text-[length:var(--type-page)]">
        <Copy source={title} />
      </h1>
    </div>
  );
}
