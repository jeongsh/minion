import Image from "next/image";
import type { ReactNode } from "react";

import megaphoneBuddy from "@/assets/characters/megapon-1.png";

export function ErrorState({
  code,
  title,
  body,
  action,
  digest,
}: {
  code: string;
  title: ReactNode;
  body: ReactNode;
  action: ReactNode;
  digest?: string;
}) {
  return (
    <section data-ads-blocked="true" className="mx-auto flex w-full max-w-xl flex-col items-center text-center">
      <p className="type-badge uppercase tracking-[0.16em] text-[var(--ui-muted)]">{code}</p>
      <Image
        src={megaphoneBuddy}
        alt=""
        priority
        sizes="128px"
        className="mt-5 h-28 w-28 object-contain drop-shadow-[0_10px_20px_rgba(34,197,94,0.14)] sm:h-32 sm:w-32"
      />
      <h1 className="type-page mt-4 text-[var(--ui-ink)]">{title}</h1>
      <p className="type-body mt-title-copy max-w-md text-[var(--ui-muted)]">{body}</p>
      {digest ? <p className="mt-title-copy font-mono text-[13px] text-[var(--ui-muted)]">digest: {digest}</p> : null}
      <div className="mt-copy-action flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">{action}</div>
    </section>
  );
}
