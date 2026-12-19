import { localizedMetadata } from "@/i18n/server";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/current-user";
import { safeOnboardingNext } from "@/lib/auth/onboarding";

const metadata = { title: "최애팀 선택 · MINION", robots: { index: false, follow: false } };

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default async function FavoriteTeamOnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeOnboardingNext((await searchParams).next);
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/onboarding/favorite-team")}`);
  redirect(`/?onboarding=1&next=${encodeURIComponent(next)}`);
}
