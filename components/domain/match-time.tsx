import { useLocale } from "next-intl";
import { useCopy } from "@/components/use-copy";
import { KST_TIMEZONE } from "@/lib/view-data";

export function MatchDateTime({ value }: { value: string }) {
  const locale = useLocale();
  return new Intl.DateTimeFormat(locale, {
    timeZone: KST_TIMEZONE, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

export function GameDuration({ seconds }: { seconds?: number | null }) {
  const copyText = useCopy();
  return seconds ? copyText("{0}분 {1}초", [Math.floor(seconds / 60), seconds % 60]) : "-";
}
