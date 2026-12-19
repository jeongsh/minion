"use client";

import { useLocale } from "next-intl";

import { useSyncExternalStore } from "react";
import { formatCommunityDate, formatRelativeOrDate } from "@/components/community/format";

const subscribe = () => () => {};

/** Hydrate with a deterministic date before computing time-dependent relative text. */
export function useRelativeDateLabel(value: string) {
  const locale = useLocale();
  return useSyncExternalStore(
    subscribe,
    () => formatRelativeOrDate(value, locale),
    () => formatCommunityDate(value, locale),
  );
}

export function RelativeDate({ value }: { value: string }) {
  const label = useRelativeDateLabel(value);
  return <time dateTime={value}>{label}</time>;
}
