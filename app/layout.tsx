import { localizedMetadata } from "@/i18n/server";
import { LanguageProvider } from "@/components/i18n";
import { getLocale, getMessages } from "next-intl/server";
import { Suspense } from "react";
import { RootLoadingSkeleton } from "@/components/navigation/root-loading-skeleton";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { AdDocumentBoundary } from "@/components/ads/ad-runtime";
import { AppShell, type AppShellUser } from "@/components/layout/app-shell";
import { NavigationTransitionProvider } from "@/components/navigation/navigation-transition-provider";
import { ToastProvider } from "@/components/ui/toast";
import { SpoilerFreeProvider } from "@/lib/spoiler-free/spoiler-free-context";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getExistingGuestKey } from "@/lib/community/guest-identity";
import { inboxTopic } from "@/lib/notifications/inbox-signal";
import { isCurrentUserAdmin } from "@/lib/auth/admin";
import { getVerifiedAuth } from "@/lib/auth/verified-user";
import { countOpenSupportInquiries } from "@/lib/data/support-admin";
import { getTeams } from "@/lib/data/lck";
import { getFollowedTeamIds } from "@/lib/fan/followed-teams";
import { getFavoriteTeamId } from "@/lib/fan/favorite-team";
import { getNotificationPreferences } from "@/lib/notifications/preferences";
import { getRankProfile } from "@/lib/rank/queries";
import { AutoCheckIn } from "@/components/rank/auto-check-in";
import { siteBaseUrl } from "@/lib/site";
import { IOS_APP_STORE_ID } from "@/lib/app-store-links";
import { PRETENDARD_UNICODE_FALLBACK_CSS } from "@/packages/fonts/pretendard";
import "./globals.css";

const themeInitScript = `
(function(){
  try {
    var storageKey = 'minion-theme';
    var savedTheme = localStorage.getItem(storageKey);
    var hasUserTheme = savedTheme === 'dark' || savedTheme === 'light';
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = hasUserTheme ? savedTheme : (prefersDark ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', theme === 'dark' ? '#141517' : '#ffffff');
  } catch (e) {}
})();
`;

const defaultTitle = "LCK 경기 일정·결과·승부예측·팬톡 | MINION";
const defaultDescription = "LCK 경기 일정과 결과, 팀 순위와 선수 기록을 MINION에서 확인하세요. 승부예측, 경기별 팬 평가, 팀별 팬톡과 LCK 이적시장·찌라시 소식까지 한곳에서 즐길 수 있습니다.";

const metadata: Metadata = {
  title: defaultTitle,
  description: defaultDescription,
  metadataBase: new URL(siteBaseUrl()),
  itunes: { appId: IOS_APP_STORE_ID },
  openGraph: {
    title: defaultTitle,
    description: defaultDescription,
    siteName: "MINION",
    images: [{ url: "/images/minion-og-20260829.png", width: 1200, height: 630 }],
  },
  verification: {
    other: { "naver-site-verification": "e5b9086e86ccaedc10305bf4dc5325f6051a1a05" },
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: defaultDescription,
    images: ["/images/minion-og-20260829.png"],
  },
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const adsenseClient = process.env.NEXT_PUBLIC_GOOGLE_ADSENSE_CLIENT;

  return (
    <html lang={locale === "zh" ? "zh-Hans" : locale} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: PRETENDARD_UNICODE_FALLBACK_CSS }} />
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content="#ffffff" suppressHydrationWarning />
        {adsenseClient ? <meta name="google-adsense-account" content={adsenseClient} /> : null}
        <Script id="minion-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
      </head>
      <body>
        <LanguageProvider locale={locale} messages={messages}>
          <ToastProvider>
            <SpoilerFreeProvider>
              <NavigationTransitionProvider>
                <Suspense fallback={<RootLoadingSkeleton />}>
                  <ResolvedShell>{children}</ResolvedShell>
                </Suspense>
              </NavigationTransitionProvider>
            </SpoilerFreeProvider>
          </ToastProvider>
        </LanguageProvider>
        <Analytics />
      </body>
    </html>
  );
}

async function ResolvedShell({ children }: { children: React.ReactNode }) {
  const userPromise = getCurrentUser();
  const adminPromise = isCurrentUserAdmin();
  const [user, isAdminUser, rankProfile, followedTeamIds, favoriteTeamId, shellTeams, notificationPreferences, pendingSupportInquiryCount, guestKey] = await Promise.all([
    userPromise,
    adminPromise,
    getVerifiedAuth().then((auth) => auth ? getRankProfile(auth.user.id) : null),
    // 비로그인 쿠키 팔로우는 기존처럼 shell에 노출하지 않는다.
    userPromise.then((current) => current ? getFollowedTeamIds() : []),
    getFavoriteTeamId(),
    getTeams(),
    getNotificationPreferences(),
    adminPromise.then((admin) => admin ? countOpenSupportInquiries() : 0),
    userPromise.then((current) => current ? null : getExistingGuestKey()),
  ]);
  const shellUser: AppShellUser = user && rankProfile
    ? {
      id: user.id,
      nickname: user.nickname,
      profileImageUrl: user.profileImageUrl,
      tier: rankProfile.tier,
      lp: rankProfile.lp,
    }
    : null;
  return (
    <>
      <AdDocumentBoundary />
      {user ? <AutoCheckIn key={`check-in:${user.id}`} userId={user.id} /> : null}
      <AppShell
        key={`shell:${user?.id ?? "guest"}`}
        currentUser={shellUser}
        isAdminUser={isAdminUser}
        pendingSupportInquiryCount={pendingSupportInquiryCount}
        followedTeamIds={followedTeamIds}
        favoriteTeamId={favoriteTeamId}
        shellTeams={shellTeams}
        notificationPreferences={notificationPreferences}
        notificationTopic={user ? inboxTopic({ userId: user.id }) : guestKey ? inboxTopic({ guestKey }) : null}
      >
        {children}
      </AppShell>
    </>
  );
}
