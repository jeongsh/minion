"use client";

import { useCopy } from "@/components/i18n";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FilterDropdown, type FilterOption } from "@/components/match-filter-dropdown";

export function PlayerSegmentSelect({
  seasons,
  activeSeason,
  activeSegment,
  tournaments,
}: {
  seasons: number[];
  activeSeason: number;
  activeSegment: string;
  tournaments: FilterOption[];
}) {
  const copyText = useCopy();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  function select(season: string, segment: string) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("season", season);
    if (segment === "all") next.delete("segment");
    else next.set("segment", segment);
    router.push(`${pathname}?${next}`, { scroll: false });
  }

  return (
    <div className="grid w-full min-w-0 grid-cols-2 gap-1.5 md:w-auto md:grid-cols-[8rem_11rem]" role="group" aria-label={copyText("선수 통계 범위")}>
      <FilterDropdown
        ariaLabel={copyText("시즌 선택")}
        options={seasons.map(season => ({ value: String(season), label: copyText("{0} 시즌", [season]) }))}
        selected={String(activeSeason)}
        onSelect={value => { if (value !== String(activeSeason)) select(value, "all"); }}
        triggerClassName="w-full"
      />
      <FilterDropdown
        ariaLabel={copyText("대회 선택")}
        options={tournaments}
        selected={activeSegment}
        onSelect={value => { if (value !== activeSegment) select(String(activeSeason), value); }}
        triggerClassName="w-full"
      />
    </div>
  );
}
