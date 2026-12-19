import { useCopy } from "@/components/use-copy";
import { NavigationLoadingOverlay } from "@/components/navigation/navigation-loading-overlay";
import { TeamsLoadingSkeleton } from "@/components/navigation/route-loading-skeleton";

export default function Loading() {
  const copyText = useCopy();
  return <><TeamsLoadingSkeleton /><NavigationLoadingOverlay label={copyText("팀 정보를 불러오는 중입니다")} /></>;
}
