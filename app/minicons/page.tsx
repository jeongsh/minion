import { localizedMetadata } from "@/i18n/server";
import { createCopy } from "@/components/use-copy";
import { getTranslations } from "next-intl/server";
import { Copy } from "@/components/i18n";
import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { getPublishedMiniconPacks } from "@/lib/data/minicons";
import { MiniconCatalog } from "./minicon-catalog";
import { MiniconTabs } from "./minicon-tabs";

export const dynamic = "force-dynamic";

const metadata: Metadata = {
  title: "미니콘 · MINION",
  description: "MINION 커뮤니티에서 사용할 미니콘을 둘러보고 내 목록을 설정하거나 새 미니콘을 신청합니다.",
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default async function MiniconsPage() {
  const copyText = createCopy(await getTranslations());
  const packs = (await getPublishedMiniconPacks()).map(pack => {
    if (!pack.isOfficial) return pack;
    return {
      ...pack,
      name: copyText(pack.name),
      description: copyText(pack.description),
      creatorName: pack.creatorName && copyText(pack.creatorName),
      items: pack.items.map(item => ({ ...item, name: copyText(item.name) })),
    };
  });

  return (
    <main className="min-h-screen text-[var(--ui-text)]">
      <div className="layout-wide max-w-6xl pb-20 pt-6 sm:pt-10">
        <PageHeader title={copyText("미니콘")} />

        <MiniconTabs active="catalog" />

        <section className="mt-5" aria-label={copyText("공개 미니콘 목록")}>
          <p className="mb-2 text-right text-[13px] font-normal text-[var(--ui-muted)]">{copyText("총 {0}개", [packs.length])}</p>
          {packs.length > 0 ? (
            <MiniconCatalog packs={packs} />
          ) : (
            <div className="rounded-lg bg-[var(--ui-surface-muted)] px-5 py-10 text-center">
              <p className="text-[16px] font-normal text-[var(--ui-muted)]"><Copy source={"아직 공개된 미니콘이 없습니다."} /></p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
