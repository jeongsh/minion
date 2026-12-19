import { useCopy } from "@/components/use-copy";
import { NavigationLoadingOverlay } from "@/components/navigation/navigation-loading-overlay";
import { ScheduleLoadingSkeleton } from "@/components/navigation/route-loading-skeleton";

export default function Loading() {
  const copyText = useCopy();
  return <><ScheduleLoadingSkeleton /><NavigationLoadingOverlay label={copyText("일정을 불러오는 중입니다")} /></>;
}
