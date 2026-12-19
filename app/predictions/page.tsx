import { localizedMetadata } from "@/i18n/server";
import { Copy } from "@/components/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { ChartNoAxesCombined, ChevronRight } from "lucide-react";

import { getCurrentUser } from "@/lib/auth/current-user";
import { getAllTeams, getTournaments } from "@/lib/data/lck";
import { getPredictionWeek } from "@/lib/data/prediction-week";
import { getPredictionMarketData } from "@/lib/predictions";

import { PredictionBoard } from "./prediction-board";

export const dynamic = "force-dynamic";

const metadata: Metadata = {
  title: "LCK 승부예측 - 경기 결과 맞히고 LP 받기 | MINION",
  description: "LCK 경기 승부와 세트 스코어를 예측하고 LP를 모아 보세요. 팬들의 예측 비율과 적중률, 예측 랭킹을 경기마다 확인할 수 있습니다.",
  alternates: { canonical: "/predictions" },
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default async function PredictionsPage({ searchParams }: { searchParams: Promise<{ week?: string | string[] }> }) {
  const { week } = await searchParams;
  // Snapshot once per dynamic request; the client receives the same cutoff for every card.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const [{ matches, navigation }, teams, tournaments, user] = await Promise.all([
    getPredictionWeek(now, typeof week === "string" ? week : undefined),
    getAllTeams(),
    getTournaments(),
    getCurrentUser(),
  ]);
  const market = await getPredictionMarketData(
    user?.id,
    undefined,
    matches.map((match) => match.id),
  );

  return (
    <main className="text-[var(--ui-text)]">
      <div className="layout-wide pt-6 sm:pt-8 xl:px-10">
        <h1 className="sr-only"><Copy source={"승부예측"} /></h1>
        <div className="mb-4 flex justify-end">
          <Link href="/predictions/report" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--ui-ink)] hover:opacity-70">
            <ChartNoAxesCombined size={17} aria-hidden="true" /><Copy source={"내 예측 리포트"} /><ChevronRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <PredictionBoard
          matches={matches}
          navigation={navigation}
          teams={teams}
          tournaments={tournaments}
          bets={market.bets} markets={market.markets}
          currentUserId={user?.id}
          balance={market.balance}
          now={now}
          leaderboard={market.rankings}
        />
      </div>
    </main>
  );
}
