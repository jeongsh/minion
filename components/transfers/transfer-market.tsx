"use client";
import { useLocale } from "next-intl";
import { Copy, useCopy } from "@/components/i18n";
import { SearchInput } from "@/components/ui/search-input";


import { useMemo, useState } from "react";
import { ChevronsRight, Crown, UserRound } from "lucide-react";
import { FilterDropdown } from "@/components/match-filter-dropdown";
import { TeamLogo } from "@/components/ui/team-logo";
import { AdSlot } from "@/components/ui/ad-slot";
import { A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import { useSwiperResize } from "@/components/ui/use-swiper-resize";
import "swiper/css";
import styles from "./transfer-market.module.css";
import { SegmentedToggle } from "@/components/ui/tabs";
import type { Team } from "@/lib/types";
import { transferEventsInStorageOrder, transferRosterViews } from "@/lib/transfers/view";
import { isUnconfirmedTransfer, transferArticleUrl, latestPlayerEvents, lckTeamCode, marketEvents, movementCategory, normalizeTransferName, TRANSFER_KIND_LABELS, TRANSFER_ROLES, type TransferEvent, type TransferMarket, type TransferPerson, type TransferRole } from "@/lib/transfers/types";

const ROLE_ICONS: Record<string, string> = { TOP: "top", JGL: "jungle", MID: "middle", BOT: "bottom", SUP: "utility" };
const ROLE_LABELS: Record<TransferRole, string> = { TOP: "탑", JGL: "정글", MID: "미드", BOT: "원딜", SUP: "서포터", COACH: "감독" };
const MOVEMENT_OPTIONS = [ { value: "all", label: "전체 변동" }, { value: "domestic", label: "LCK 내 이동" }, { value: "outgoing", label: "LCK 이탈" }, { value: "incoming", label: "LCK 합류" }, { value: "renew", label: "재계약" }, { value: "leave", label: "계약 종료" }, { value: "retire", label: "은퇴" }, { value: "return", label: TRANSFER_KIND_LABELS.return }, { value: "inactive", label: "휴식 / 군 복무" } ];
const VIEW_OPTIONS = [{ key: "rosters", label: "팀별 로스터" }, { key: "moves", label: "선수 이동" }, { key: "fa", label: "FA" }];
const filterTrigger = "w-full whitespace-nowrap";
const PLAYER_TAGS = [
  { names: ["showmaker", "쇼메이커", "smash", "스매쉬", "스매시", "cvmax", "씨맥"], label: "낭만파", className: styles.dkTag },
  { names: ["faker", "페이커"], label: "GOAT", className: styles.fakerTag },
  { names: ["delight", "딜라이트"], label: "죽음을 각오한", className: styles.delightTag },
  { names: ["oner", "오너"], label: "의욕에 가득찬", className: styles.onerTag },
  { names: ["peyz", "페이즈"], label: "예의바른", className: styles.peyzTag },
  { names: ["kanavi", "카나비"], label: "피가 끓어오르는", className: styles.kanaviTag },
  { names: ["ruler", "룰러"], label: "₩정신차린₩", className: styles.rulerTag },
];

function RoleIcon({ role, small = false }: { role: TransferRole; small?: boolean }) {
  const copyText = useCopy();
  return <span className={`flex shrink-0 items-center justify-center ${small ? "w-4" : "w-5"}`} title={copyText(ROLE_LABELS[role])}>{role === "COACH" ? <UserRound size={small ? 14 : 18} className="text-[var(--ui-muted)]" aria-label={copyText("감독")} /> : <span role="img" aria-label={copyText(ROLE_LABELS[role])} className={`block bg-[var(--ui-muted)] ${small ? "size-4" : "size-5"}`} style={{ maskImage: `url(/objectives/position-${ROLE_ICONS[role]}.svg)`, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" }} />}</span>;
}

function UnconfirmedBadge({ event }: { event: TransferEvent }) {
  const copyText = useCopy();
  const rumor = event.provenance === "rumor";
  return <span className={`shrink-0 whitespace-nowrap rounded bg-[var(--ui-surface)] px-1 text-[12px] leading-4 font-medium ring-1 ring-inset ring-[var(--ui-border)] dark:ring-0 ${rumor ? "text-[var(--transfer-rumor)]" : "text-[var(--accent)]"}`}>{rumor ? copyText("루머") : copyText("거피셜")}</span>;
}

function destination(event: TransferEvent) {
  return event.to || (event.kind === "retire" ? "은퇴" : event.kind === "inactive" ? "휴식 / 군 복무" : "행선지 미정");
}

export function TransferMarketView({ market, teams, followedTeamIds = [] }: { market: TransferMarket; teams: Team[]; followedTeamIds?: string[] }) {
  const copyText = useCopy();
  const locale = useLocale();
  const setSwiper = useSwiperResize();
  const [tab, setTab] = useState("rosters");
  const [teamFilter, setTeamFilter] = useState("all");
  const [movement, setMovement] = useState("all");
  const [role, setRole] = useState("all");
  const [query, setQuery] = useState("");
  const [reports, setReports] = useState(true);
  const allEvents = useMemo(() => marketEvents(market), [market]);
  const events = allEvents.filter((e) => reports || !isUnconfirmedTransfer(e));
  const rosters = useMemo(() => transferRosterViews(market, allEvents), [market, allEvents]);
  const teamByCode = new Map(teams.flatMap((t) => { const code = lckTeamCode(t.shortName); return code ? [[code, t] as const] : []; }));
  const teamByName = new Map(teams.flatMap((t) => [t.name, t.shortName, t.slug].map((name) => [normalizeTransferName(name), t] as const)));
  const isFollowed = (code: string) => { const team = teamByCode.get(code); return team && (followedTeamIds.includes(team.id) || followedTeamIds.includes(team.fanSiteHost)); };
  const ordered = [...rosters].sort((a, b) => Number(Boolean(isFollowed(b.team))) - Number(Boolean(isFollowed(a.team))));
  const latest = latestPlayerEvents(events.filter((e) => !isUnconfirmedTransfer(e)));
  const freeAgents = latest.filter((e) => e.kind === "leave" && !e.to);
  const keyword = normalizeTransferName(query);
  const matchesTeam = (e: TransferEvent) => teamFilter === "all" || lckTeamCode(e.from) === teamFilter || lckTeamCode(e.to) === teamFilter || market.snapshot.rosters.find((r) => r.team === teamFilter)?.slots.some((s) => s.previous.some((p) => normalizeTransferName(p.name) === normalizeTransferName(e.player)));
  const matching = (e: TransferEvent) => matchesTeam(e) && (role === "all" || role === e.role) && (!keyword || normalizeTransferName(`${e.player} ${e.realName}`).includes(keyword));
  const recentEvents = allEvents.filter((e) => !isUnconfirmedTransfer(e) && matchesTeam(e));
  const visibleEvents = (tab === "fa" ? freeAgents : events).filter((e) => matching(e) && (tab === "fa" || movement === "all" || movementCategory(e) === movement || (movement === "outgoing" && movementCategory(e) === "tracked")));
  const hasAdContent = recentEvents.length > 0 || (tab === "rosters"
    ? ordered.some((roster) => (teamFilter === "all" || teamFilter === roster.team) && roster.slots.some((slot) => slot.previous.length > 0 || slot.next.length > 0))
    : visibleEvents.length > 0);

  const playerEvents = new Map(latestPlayerEvents(events).map((event) => [normalizeTransferName(event.player), event]));

  function playerName(person: TransferPerson | { name: string }, muted = false, event = playerEvents.get(normalizeTransferName(person.name)), dense = false, showTag = false) {
    const url = transferArticleUrl(event);
    const className = `inline-block max-w-full truncate align-middle ${dense ? "text-[13px] leading-4" : "text-sm leading-5"} ${muted ? "font-medium text-[var(--ui-muted)]" : "font-medium text-[var(--ui-ink)] md:font-bold"}`;
    const name = url ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={copyText("{0} 원문 뉴스", [person.name])} title={person.name} className={`${className} hover:underline`}>{person.name}</a> : <span title={person.name} className={className}>{person.name}</span>;
    const player = normalizeTransferName(person.name);
    const tag = PLAYER_TAGS.find((tag) => tag.names.includes(player));
    if (!showTag || muted || !tag) return name;
    return <span className="inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 align-middle">
      <span className={`${tag.className} ${tag.label === "GOAT" ? "text-[12px]" : "text-[13px]"} leading-4 font-medium break-keep`}>{tag.label === "GOAT" && <Crown size={12} strokeWidth={1.75} aria-hidden className="shrink-0" />}<Copy source={tag.label} /></span>
      {name}
    </span>;
  }
  function teamName(name: string, compact = false, adaptive: "movement" | "history" | false = false, small = adaptive === "movement") {
    const code = lckTeamCode(name);
    const team = (code ? teamByCode.get(code) : undefined) ?? teamByName.get(normalizeTransferName(name));
    const labelVisibility = adaptive === "movement" ? "hidden @[220px]/movement:inline" : "hidden @[480px]/history:inline";
    if (compact) return <span title={code === "DNS" ? "DN SOOPers" : copyText(team?.name ?? name)} className={`inline-flex min-w-0 max-w-20 items-center gap-1 text-[13px] font-normal text-[var(--ui-muted)] ${adaptive ? "" : "shrink-0"}`}>{team?.logoUrl && <TeamLogo team={team} size={small ? "size-4" : "size-5"} plain themeAware />}<span className={`truncate ${adaptive && team?.logoUrl ? labelVisibility : ""}`}>{copyText(team?.shortName ?? name)}</span></span>;
    return <span className="inline-flex min-w-0 items-center gap-1.5">{team && <TeamLogo team={team} size="size-5" plain themeAware />}<span className="break-words">{copyText(team?.shortName ?? name)}</span></span>;
  }
  function movementSummary(label: string, moves: TransferEvent[], incoming: boolean, team: string) {
    function rows(groups: { key: string; position: TransferRole; positionMoves: TransferEvent[] }[]) {
      return groups.map(({ key, position, positionMoves }) => <div key={key} className="grid min-h-8 min-w-0 grid-cols-[16px_minmax(0,1fr)] items-center gap-x-2 px-2 py-0.5 @[220px]/movement:px-3 dark:odd:bg-[var(--ui-card-hover)]" aria-label={`${copyText(ROLE_LABELS[position])} ${copyText(label)}`}>
        <RoleIcon role={position} small />
        <div className="min-w-0 space-y-0.5">
          {positionMoves.length ? positionMoves.map((event) => <div key={event.id} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5" aria-label={copyText("{0} {1}에서 {2}", [event.player, copyText(event.from || "이전 팀 미정"), copyText(destination(event))])}>
            {playerName({ name: event.player }, false, event, true)}
            {isUnconfirmedTransfer(event) && <UnconfirmedBadge event={event} />}
            <div className="flex min-w-0 max-w-full items-center gap-1" title={`${copyText(event.from || "이전 팀 미정")} → ${copyText(destination(event))}`}>
              {teamName(event.from || "미정", true, "movement")}
              <ChevronsRight size={14} strokeWidth={1.75} className="shrink-0 text-[var(--ui-muted)]" aria-hidden />
              {teamName(destination(event), true, "movement")}
            </div>
          </div>) : <span className="text-[13px] font-normal text-[var(--ui-muted)]" aria-label={copyText("{0} {1} 없음", [copyText(ROLE_LABELS[position]), copyText(label)])}>—</span>}
        </div>
      </div>);
    }
    return <section className="@container/movement min-w-0 bg-[var(--ui-surface)] dark:bg-[var(--ui-card-bg)]" aria-label={`${team} ${copyText(label)}`}>
      <h3 className={`flex h-8 items-center gap-2 border-b border-[var(--ui-card-divider)] bg-[var(--ui-card-bg)] px-3 text-sm font-bold ${incoming ? "text-[var(--accent)]" : "text-[var(--ui-ink)]"}`}><Copy source={label} /><span className="text-[13px] font-normal text-[var(--ui-muted)]">{moves.length}</span></h3>
      <div className="divide-y divide-[var(--ui-card-divider)] dark:divide-transparent md:hidden" aria-label={copyText("{0} {1} 선수 목록", [team, copyText(label)])}>
        {rows(transferEventsInStorageOrder(moves, market).map((event) => ({ key: event.id, position: event.role, positionMoves: [event] })))}
      </div>
      <div className="hidden divide-y divide-[var(--ui-card-divider)] dark:divide-transparent md:block" aria-label={copyText("{0} {1} 선수 목록", [team, copyText(label)])}>
        {rows([...TRANSFER_ROLES, "COACH" as const].map((position) => ({ key: position, position, positionMoves: moves.filter((event) => event.role === position) })))}
      </div>
    </section>;
  }

  return <div className="min-w-0">
    <section className="relative mb-4 min-w-0" aria-label={copyText("최근 변동")}>
      {recentEvents.length ? <>
        <Swiper key={teamFilter} modules={[A11y]} onSwiper={setSwiper} slidesPerView="auto" spaceBetween={6} watchOverflow grabCursor>
          {recentEvents.map((event) => <SwiperSlide key={event.id} style={{ width: "auto", maxWidth: "100%", height: "auto" }}>
            <article className="flex min-h-8 w-max flex-nowrap items-center gap-x-1.5 rounded-md bg-[var(--ui-card-bg)] px-1.5 py-0.5">
              <span className="shrink-0 rounded bg-[var(--ui-surface)] px-1 text-[13px] leading-5 font-medium text-[var(--accent)]">{copyText(TRANSFER_KIND_LABELS[event.kind])}</span>
              {playerName({ name: event.player }, false, event, true)}
              <div className="flex min-w-0 items-center gap-1 text-[13px] font-normal text-[var(--ui-muted)]">{teamName(event.from || "미정", true, false, true)}{event.kind !== "renew" && <><ChevronsRight size={14} strokeWidth={1.75} className="shrink-0" aria-hidden />{teamName(destination(event), true, false, true)}</>}</div>
            </article>
          </SwiperSlide>)}
        </Swiper>
      </> : <p className="type-body text-[var(--ui-muted)]">{copyText("확인된 변동이 없습니다.")}</p>}
    </section>
    <AdSlot enabled={hasAdContent} placement="horizontal" className="mb-6 h-[60px] xl:h-[90px]" />
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <SegmentedToggle items={VIEW_OPTIONS} activeKey={tab} onSelect={setTab} ariaLabel={copyText("이적시장 보기")} controlsId="transfer-market-content" />
        <FilterDropdown ariaLabel={copyText("팀 선택")} selected={teamFilter} onSelect={setTeamFilter} options={[{ value: "all", label: "전체 팀" }, ...ordered.map((roster) => ({ value: roster.team, label: roster.team === "DNS" ? "DN SOOPers" : teamByCode.get(roster.team)?.shortName ?? roster.team }))]} rootClassName="min-w-[104px] sm:min-w-[140px]" triggerClassName={filterTrigger} triggerTypography="ui" />
        {tab !== "rosters" && <>
        {tab === "moves" && <FilterDropdown ariaLabel={copyText("변동 종류")} selected={movement} onSelect={setMovement} options={MOVEMENT_OPTIONS} rootClassName="min-w-[128px]" triggerClassName={filterTrigger} triggerTypography="ui" />}
        <FilterDropdown ariaLabel={copyText("포지션")} selected={role} onSelect={setRole} options={[{ value: "all", label: "전체 포지션" }, ...[...TRANSFER_ROLES, "COACH" as const].map((r) => ({ value: r, label: ROLE_LABELS[r] }))]} rootClassName="min-w-[128px]" triggerClassName={filterTrigger} triggerTypography="ui" />
        {tab === "moves" && <label className="flex h-8 items-center gap-1.5 text-[13px] font-medium text-[var(--ui-text)]"><input type="checkbox" checked={reports} onChange={(e) => setReports(e.target.checked)} className="size-3.5 accent-[var(--accent)]" />{copyText("거피셜·루머 포함")}</label>}
        <SearchInput aria-label={copyText("선수 검색")} value={query} onChange={event=>setQuery(event.target.value)} placeholder={copyText("선수 검색")} containerClassName="basis-full sm:ml-auto sm:max-w-60 sm:basis-auto" />
        </>}
    </div>
    {tab === "rosters" ? <div id="transfer-market-content" className="space-y-3" aria-label={copyText("팀별 로스터")}>
      {ordered.filter((r) => teamFilter === "all" || teamFilter === r.team).map((roster) => {
        const team = teamByCode.get(roster.team);
        const { arrivals, departures } = roster;
        return <article key={roster.team} className="grid min-w-0 grid-cols-1 gap-px overflow-hidden rounded-md bg-[var(--ui-border)] p-px md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <section className="min-w-0 bg-[var(--ui-surface)] dark:bg-[var(--ui-card-bg)]" aria-label={copyText("{0} 포지션별 로스터", [roster.team])}>
          <header className="relative flex h-8 items-center gap-2 border-b border-[var(--ui-card-divider)] bg-[var(--ui-card-bg)] px-3">
            <TeamLogo team={team} size="size-5" plain themeAware />
            <h2 className="max-w-40 break-keep text-sm font-bold leading-5">{roster.team === "DNS" ? "DN SOOPers" : copyText(team?.name ?? roster.team)}</h2>
          </header>
          <div className="divide-y divide-[var(--ui-card-divider)] dark:divide-transparent">
            {[...roster.slots.filter((s) => s.role !== "COACH"), ...roster.slots.filter((s) => s.role === "COACH")].map((slot) => {
              return <div key={slot.role} className="grid min-h-8 grid-cols-[16px_minmax(0,1fr)_14px_minmax(0,1fr)] items-center gap-x-2 px-3 py-0.5 dark:odd:bg-[var(--ui-card-hover)]">
              <RoleIcon role={slot.role} small />
              <div className="min-w-0" aria-label={copyText("기존 선수")}>{slot.previous.map((p) => <div key={p.name}>
                {playerName(p, true, undefined, true)}
              </div>)}</div>
              <ChevronsRight size={14} strokeWidth={1.75} className="text-[var(--ui-muted)]" aria-hidden />
              <div className="min-w-0 text-right" aria-label={copyText("새 로스터")}>{slot.next.length ? slot.next.map(({ person, tag }) => <div key={person.name}>
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
                  {tag && !tag.hidden && (isUnconfirmedTransfer(tag.event) ? <UnconfirmedBadge event={tag.event} /> : <span className="type-meta shrink-0 text-[var(--accent)]"><Copy source={tag.label} /></span>)}
                  {playerName(person, false, undefined, true, true)}
                </div>
              </div>) : <span aria-label={copyText("미발표")} className="text-[13px] font-medium text-[var(--ui-muted)]">—</span>}</div>
            </div>;
            })}
          </div>
          </section>
            {movementSummary("합류", arrivals, true, roster.team)}
            {movementSummary("이탈", departures, false, roster.team)}
        </article>;
      })}
    </div> : <div id="transfer-market-content" className="@container/history" aria-live="polite">
      {visibleEvents.length ? <div className="divide-y divide-[var(--ui-card-divider)]">{visibleEvents.map((e) => <article key={e.id} className="grid min-h-10 md:min-h-14 min-w-0 grid-cols-[minmax(0,100px)_auto_minmax(64px,1fr)_auto] items-center gap-2 py-2 md:py-3 @[640px]/history:grid-cols-[90px_140px_auto_minmax(0,1fr)_104px] @[640px]/history:gap-3" aria-label={copyText("{0} {1} {2}에서 {3}{4}", [e.player, copyText(TRANSFER_KIND_LABELS[e.kind]), copyText(e.from || "이전 팀 미정"), copyText(destination(e)), e.date ? `, ${e.date}` : ""])}>
        <time className="hidden whitespace-nowrap text-[13px] font-normal text-[var(--ui-muted)] @[640px]/history:block">{e.date ?? copyText("날짜 미상")}</time>
        <div className="flex min-w-0 items-center gap-2"><span className="hidden shrink-0 @[640px]/history:block"><RoleIcon role={e.role} /></span><span className="min-w-0">{playerName({ name: e.player }, false, e)}</span>{isUnconfirmedTransfer(e) && <UnconfirmedBadge event={e} />}</div>
        <span className="w-fit whitespace-nowrap rounded bg-[var(--ui-card-bg)] px-2 py-0.5 text-[13px] font-medium">{copyText(TRANSFER_KIND_LABELS[e.kind])}</span>
        <div className="flex min-w-0 items-center gap-1.5" title={`${copyText(e.from || "이전 팀 미정")}${e.kind !== "renew" ? ` → ${copyText(destination(e))}` : ""}`}>{teamName(e.from || "미정", true, "history")}{e.kind !== "renew" && <><ChevronsRight size={18} strokeWidth={1.75} className="shrink-0 text-[var(--ui-muted)]" aria-hidden />{teamName(destination(e), true, "history")}</>}</div>
        <span className="whitespace-nowrap text-right text-[13px] font-normal text-[var(--ui-muted)]" title={e.contractUntil ? copyText("{0} 계약 종료일", [e.player]) : undefined}>{e.contractUntil?.replaceAll("-", ".")}</span>
      </article>)}</div> : <p className="rounded-xl bg-[var(--ui-card-bg)] px-5 py-10 text-center type-body text-[var(--ui-muted)]">{tab === "fa" ? copyText("확인된 FA 선수가 없습니다.") : copyText("조건에 맞는 변동 소식이 없습니다.")}</p>}
      {tab === "fa" && <section className="mt-8"><h2 className="home-section-title mb-3 text-xl font-normal">{copyText("계약 종료 예정")}</h2><p className="mb-4 type-body text-[var(--ui-muted)]">{copyText("실제 계약 종료가 발표되기 전까지는 FA로 분류하지 않습니다.")}</p><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{market.snapshot.faCandidates.filter((p) => (teamFilter === "all" || p.team === teamFilter) && (role === "all" || role === p.role) && (!keyword || normalizeTransferName(p.player).includes(keyword)) && !latest.some((e) => normalizeTransferName(e.player) === normalizeTransferName(p.player))).map((p) => <div key={`${p.team}:${p.player}`} className="flex items-center gap-3 rounded-xl bg-[var(--ui-card-bg)] p-3"><RoleIcon role={p.role} />{playerName({ name: p.player })}<span className="ml-auto">{teamName(p.team, true)}</span></div>)}</div></section>}
    </div>}
    {tab !== "rosters" && <footer className="mt-5 text-[13px] font-normal leading-5 text-[var(--ui-muted)]">{copyText("업데이트 시각")} {new Intl.DateTimeFormat(locale, { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(market.checked_at))}</footer>}
    <AdSlot enabled={hasAdContent} placement="horizontal" className="mt-6 h-[60px] xl:h-[90px]" />
  </div>;
}
