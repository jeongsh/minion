import { useCopy } from "@/components/use-copy";
import { NavigationLoadingOverlay } from "@/components/navigation/navigation-loading-overlay";
import { PredictionLoadingSkeleton } from "@/components/navigation/route-loading-skeleton";

export default function Loading() {
  const copyText = useCopy();
  return <><PredictionLoadingSkeleton /><NavigationLoadingOverlay label={copyText("승부예측을 불러오는 중입니다")} /></>;
}
