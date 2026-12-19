import { useCopy } from "@/components/use-copy";
import { NavigationLoadingOverlay } from "@/components/navigation/navigation-loading-overlay";
import { PlayersLoadingSkeleton } from "@/components/navigation/route-loading-skeleton";

export default function Loading() {
  const copyText = useCopy();
  return <><PlayersLoadingSkeleton /><NavigationLoadingOverlay label={copyText("선수 목록을 불러오는 중입니다")} /></>;
}
