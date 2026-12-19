import { getServerCopy } from "@/i18n/server";
import { createCopy } from "@/components/use-copy";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import { DataTable } from "@/components/ui/data-table";
import { FanPageShell, FanSubpageHeader } from "@/components/fan/fan-page-shell";
import { getTeamByRouteKey } from "@/lib/team-themes";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ teamSlug: string }>;
}): Promise<Metadata> {
  const translateMeta = await getServerCopy();
  const { teamSlug } = await params;
  const fanSlug = getTeamByRouteKey(teamSlug)?.fanSiteHost ?? teamSlug;
  return { title: translateMeta("팀 정보"), alternates: { canonical: `/fan/${fanSlug}/info` } };
}

export default async function FanInfoPage({
  params,
}: {
  params: Promise<{ teamSlug: string }>;
}) {
  const copyText = createCopy(await getTranslations());
  const { teamSlug } = await params;
  const team = getTeamByRouteKey(teamSlug);
  const rows = team
    ? [
        { label: "공식 홈페이지", value: team.officialHomepageUrl },
        { label: "유튜브", value: team.officialYoutubeUrl },
        { label: "X", value: team.officialXUrl },
        { label: "인스타그램", value: team.officialInstagramUrl },
      ]
    : [];

  return (
    <FanPageShell>
      <FanSubpageHeader
        title={copyText("팀 정보")}
        breadcrumbs={[{ label: team?.shortName ?? teamSlug.toUpperCase(), href: `/fan/${teamSlug}` }, { label: "팀 정보" }]}
      />
      <DataTable
        rows={rows}
        columns={[
          { key: "label", label: "항목", render: (row) => copyText(row.label) },
          { key: "value", label: "링크", render: (row) => row.value },
        ]}
      />
    </FanPageShell>
  );
}
