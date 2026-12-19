import { localizedMetadata } from "@/i18n/server";
import { useCopy } from "@/components/use-copy";
import { CommunityRules } from "@/components/community/community-rules";
import { PageHeader } from "@/components/ui/page-header";

const metadata = { title: "커뮤니티 이용 규칙" };

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default function CommunityRulesPage() {
  const copyText = useCopy();
  return (
    <main className="subpage community-neutral min-h-screen">
      <div className="layout-wide flex max-w-3xl flex-col gap-5 py-6 sm:py-8">
        <PageHeader
          eyebrow="COMMUNITY"
          title={copyText("이용 규칙")}
          breadcrumbs={[{ label: "커뮤니티", href: "/community" }, { label: "이용 규칙" }]}
        />
        <CommunityRules />
      </div>
    </main>
  );
}
