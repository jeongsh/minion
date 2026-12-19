"use client";

import { NextIntlClientProvider, useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import { createCopy, type CopyValues } from "@/components/use-copy";

export function LanguageProvider({ children, locale, messages }: {
  children: ReactNode;
  locale: string;
  messages: Record<string, string>;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Seoul">
      {children}
    </NextIntlClientProvider>
  );
}

export function useCopy() {
  const t = useTranslations();
  return useMemo(() => createCopy(t), [t]);
}

export function Copy({ source, values }: { source: ReactNode; values?: CopyValues }) {
  const translate = useCopy();
  return typeof source === "string" ? translate(source, values) : source;
}
