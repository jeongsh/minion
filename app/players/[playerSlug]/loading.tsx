import { useCopy } from "@/components/use-copy";
import { NavigationLoadingOverlay } from "@/components/navigation/navigation-loading-overlay";
import { PlayerDetailLoadingSkeleton } from "@/components/navigation/route-loading-skeleton";

export default function Loading() {
  const copyText = useCopy();
  return <><PlayerDetailLoadingSkeleton /><NavigationLoadingOverlay label={copyText("선수 정보를 불러오는 중입니다")} /></>;
}
