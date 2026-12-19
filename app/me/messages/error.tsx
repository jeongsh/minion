"use client";

import { useCopy } from "@/components/i18n";
import { Button } from "@/components/ui/button";

export default function MessagesError({ reset }: { reset: () => void }) {
  const copyText = useCopy();
  return <div className="space-y-4 py-12 text-center"><p role="alert" className="type-body text-[var(--ui-muted)]">{copyText("쪽지를 불러오지 못했습니다.")}</p><Button onClick={reset}>{copyText("다시 시도")}</Button></div>;
}
