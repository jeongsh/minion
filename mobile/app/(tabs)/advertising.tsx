import { useCopy } from "@/lib/i18n";
import { InAppWebPage } from '@/components/in-app-web-page';

export default function AdvertisingScreen() {
  const copyText = useCopy();
  return <InAppWebPage path="/advertising" title={copyText("광고·제휴 문의")} />;
}
