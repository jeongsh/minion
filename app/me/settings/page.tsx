import { localizedMetadata } from "@/i18n/server";
import { redirect } from "next/navigation";

const metadata = {
  title: "설정 · MINION",
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default function SettingsPage() {
  redirect("/me#profile");
}
