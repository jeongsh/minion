import { translateCopy } from "@/packages/i18n/translate";
import { useTranslations } from "next-intl";

export type CopyValues = readonly (string | number)[];

// Keep the source as fallback so Korean uses the same placeholder order as the UI.
export function createCopy(t: ReturnType<typeof useTranslations>) {
  return (source: string, values?: CopyValues) => translateCopy(t, source, values);
}

export function useCopy() {
  return createCopy(useTranslations());
}
