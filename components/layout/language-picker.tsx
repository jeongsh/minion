"use client";

import { Globe } from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { FilterDropdown } from "@/components/match-filter-dropdown";
import { useCopy } from "@/components/i18n";

const languages = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "English" },
  { value: "zh", label: "简体中文" },
];

export function LanguagePicker() {
  const locale = useLocale();
  const router = useRouter();
  const t = useCopy();
  return (
    <FilterDropdown
      ariaLabel={t("언어")}
      options={languages}
      selected={locale}
      appearance="plain"
      rootClassName="ml-auto"
      triggerClassName="w-11 justify-center text-[var(--ui-muted)]"
      triggerIcon={<Globe size={20} />}
      iconOnly
      mobileSheet={{ title: t("언어"), rows: "check" }}
      onSelect={(value) => {
        if (value === locale) return;
        document.cookie = `minion-locale=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
        const url = new URL(window.location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.delete("lang");
          window.history.replaceState(null, "", url);
        }
        router.refresh();
      }}
    />
  );
}
