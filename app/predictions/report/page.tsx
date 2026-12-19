import { localizedMetadata } from "@/i18n/server";
import { getTranslations } from "next-intl/server";
import { createCopy } from "@/components/use-copy";
import { Copy } from "@/components/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { buttonClassName } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getMyPredictionReport } from "@/lib/data/prediction-report";
import { PredictionReportView } from "./report-view";

export const dynamic = "force-dynamic";
const metadata: Metadata = { title: "내 예측 리포트 | MINION", robots: { index: false, follow: false } };

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default async function PredictionReportPage({ searchParams }: { searchParams: Promise<{ period?: string; tournament?: string; status?: string; page?: string }> }) {
  const copyText = createCopy(await getTranslations());
  const data = await getMyPredictionReport(await searchParams);
  return (
    <main className="layout-wide min-w-0 py-6 text-[var(--ui-text)] sm:py-8 xl:px-10">
      <PageHeader title={copyText("내 예측 리포트")} breadcrumbs={[{ label: "홈", href: "/" }, { label: "승부예측", href: "/predictions" }, { label: "내 예측 리포트" }]} action={<Link href="/predictions" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"><ArrowLeft size={16} aria-hidden="true" /><Copy source={"승부예측"} /></Link>} />
      {data ? <PredictionReportView {...data} /> : (
        <div className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="type-body text-[var(--ui-muted)]"><Copy source={"내 예측 기록을 보려면 로그인해 주세요."} /></p>
          <Link href="/login?next=/predictions/report" className={buttonClassName()}><Copy source={"로그인"} /></Link>
        </div>
      )}
    </main>
  );
}
