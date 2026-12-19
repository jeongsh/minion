import { useCopy } from "@/components/use-copy";
import { Copy } from "@/components/i18n";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { AndroidLogo, AppleLogo } from "@/components/layout/store-logos";
import { ANDROID_PLAY_STORE_URL, IOS_APP_STORE_URL } from "@/lib/app-store-links";

export function SiteFooter({ accentColor }: { accentColor?: string }) {
  const copyText = useCopy();
  return <footer className="bg-[var(--page-background)] text-[#18191c] dark:text-[#f8f8f8]">
    <div className="layout-wide pb-[calc(74px+env(safe-area-inset-bottom))] pt-10 text-left md:pb-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <BrandLogo accentColor={accentColor} className="w-16 shrink-0" />
        <nav className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] font-medium text-[#666a71] dark:text-[#a0a7b2]" aria-label={copyText("서비스 안내 및 정책")}>
          <Link prefetch={false} href="/about" className="hover:text-[#18191c] dark:hover:text-white"><Copy source={"서비스 소개"} /></Link>
          <Link prefetch={false} href="/terms" className="hover:text-[#18191c] dark:hover:text-white"><Copy source={"이용약관"} /></Link>
          <Link prefetch={false} href="/privacy" className="hover:text-[#18191c] dark:hover:text-white"><Copy source={"개인정보처리방침"} /></Link>
          <Link prefetch={false} href="/community/rules" className="hover:text-[#18191c] dark:hover:text-white"><Copy source={"커뮤니티 운영원칙"} /></Link>
          <Link prefetch={false} href="/advertising" className="hover:text-[#18191c] dark:hover:text-white"><Copy source={"광고·제휴 문의"} /></Link>
          <Link prefetch={false} href="/support" className="hover:text-[#18191c] dark:hover:text-white"><Copy source={"고객센터"} /></Link>
        </nav>
        <div className="flex items-center gap-1 sm:ml-auto" aria-label={copyText("MINION 앱 다운로드")}>
          <a href={IOS_APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label={copyText("App Store에서 MINION 앱 받기")} title="App Store" className="grid h-10 w-10 place-items-center rounded-xl text-[#666a71] transition hover:bg-[var(--ui-card-hover)] hover:text-[#18191c] dark:text-[#a0a7b2] dark:hover:text-white">
            <AppleLogo size={20} />
          </a>
          <a href={ANDROID_PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label={copyText("Google Play에서 MINION 앱 받기")} title="Google Play" className="grid h-10 w-10 place-items-center rounded-xl text-[#666a71] transition hover:bg-[var(--ui-card-hover)] hover:text-[#18191c] dark:text-[#a0a7b2] dark:hover:text-white">
            <AndroidLogo size={20} />
          </a>
        </div>
      </div>
      <p className="mt-2 max-w-[1100px] text-[13px] leading-5 text-[#777b82] dark:text-[#8f98a8]">
        MINION isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
      </p>
      <p className="mt-1 text-[13px] leading-5 text-[#777b82] dark:text-[#8f98a8]">
        Data adapted from <a href="https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#18191c] dark:hover:text-white">Leaguepedia</a> under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#18191c] dark:hover:text-white">CC BY-SA 3.0</a>.
      </p>
      <p className="mt-3 text-[13px] text-[#8b8e94]">© {new Date().getFullYear()} MINION. All rights reserved.</p>
    </div>
  </footer>;
}
