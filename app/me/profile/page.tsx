import { localizedMetadata } from "@/i18n/server";
import { redirect } from "next/navigation";

const metadata = {
  title: "프로필 관리 · MINION",
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default function ProfilePage() {
  redirect("/me#profile");
}
