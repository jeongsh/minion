import { useCopy } from "@/lib/i18n";
import { InAppWebPage } from '@/components/in-app-web-page';

export default function CommunityRulesScreen() {
  const copyText = useCopy();
  return <InAppWebPage path="/community/rules" title={copyText("커뮤니티 운영원칙")} />;
}
