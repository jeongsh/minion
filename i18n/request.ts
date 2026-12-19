import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

export default getRequestConfig(async () => {
  const preference = (await cookies()).get("minion-locale")?.value;
  const locale = preference === "en" || preference === "zh" ? preference : "ko";
  const messages = locale === "ko" ? {} : (await import(`../packages/i18n/${locale}.json`)).default;
  return { locale, messages, timeZone: "Asia/Seoul" };
});
