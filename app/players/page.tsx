import { localizedMetadata } from "@/i18n/server";
import { Copy } from "@/components/i18n";
import type { Metadata } from "next";
import { AdSlot } from "@/components/ui/ad-slot";

import { PlayerDirectory } from "@/components/domain/player-directory";
import { getChallengersPlayers, getPlayers, getTeamsSortedByRank } from "@/lib/data/lck";

const metadata: Metadata = {
  title: "선수단 | MINION",
  description: "LCK 선수단 명단과 포지션별 정보를 확인하세요.",
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default async function PlayersPage() {
  const [teams, players, challengersPlayers] = await Promise.all([
    getTeamsSortedByRank(),
    getPlayers(),
    getChallengersPlayers(),
  ]);
  const activePlayers = players.filter((player) => player.teamId && teams.some((team) => team.id === player.teamId));
  const activeChallengersPlayers = challengersPlayers.filter(
    (player) => player.teamId && teams.some((team) => team.id === player.teamId),
  );

  return (
    <main className="min-h-screen text-[var(--ui-text)]">
      <div className="layout-wide pb-16 pt-6 sm:pt-8">
        <h1 className="sr-only"><Copy source={"선수"} /></h1>
        <PlayerDirectory teams={teams} players={activePlayers} challengersPlayers={activeChallengersPlayers} />
        <AdSlot enabled={activePlayers.length > 0 || activeChallengersPlayers.length > 0} placement="horizontal" className="mt-6 h-[60px] xl:h-[90px]" />
      </div>
    </main>
  );
}
