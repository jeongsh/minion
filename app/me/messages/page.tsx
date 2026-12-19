import { localizedMetadata } from "@/i18n/server";
import { createCopy } from "@/components/use-copy";
import { getTranslations } from "next-intl/server";
import { Copy } from "@/components/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { UnderlineNav } from "@/components/ui/tabs";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMailbox, getMessageRecipient } from "@/lib/messages/queries";
import { DIRECT_MESSAGE_PAGE_SIZE, parseMailboxParams } from "@/packages/contracts/src/direct-messages";
import { Mailbox } from "./mailbox";

const metadata = { title: "쪽지함", robots: { index: false, follow: false } };

export function generateMetadata() {
  return localizedMetadata(metadata);
}
export const dynamic = "force-dynamic";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ box?: string; page?: string; to?: string }> }) {
  const copyText = createCopy(await getTranslations());
  const user = await getCurrentUser();
  const { box, page, to } = parseMailboxParams(await searchParams);
  if (!user) redirect(`/login?next=${encodeURIComponent(`/me/messages${to ? `?to=${to}` : ""}`)}`);
  const [mailbox, recipient] = await Promise.all([
    getMailbox(box, page),
    getMessageRecipient(to, user.id),
  ]);
  return (
    <main className="layout-reading space-y-3 py-5 sm:py-8">
      <PageHeader title={copyText("쪽지함")} breadcrumbs={[{ label: "내 계정", href: "/me" }, { label: "쪽지함" }]} />
      <UnderlineNav ariaLabel={copyText("쪽지함")} activeKey={box} items={[
        { key: "inbox", label: mailbox.unread ? copyText("받은 쪽지 ({0})", [mailbox.unread]) : copyText("받은 쪽지"), href: "/me/messages" },
        { key: "sent", label: "보낸 쪽지", href: "/me/messages?box=sent" },
      ]} />
      {to && !recipient ? <p role="alert" className="type-body text-[var(--ui-muted)]"><Copy source={"쪽지를 보낼 수 없는 사용자입니다."} /></p> : null}
      <Mailbox key={`${box}:${page}:${to ?? ""}`} box={box} messages={mailbox.messages} recipient={recipient} />
      {mailbox.total > DIRECT_MESSAGE_PAGE_SIZE || page > 1 ? (
        <nav aria-label={copyText("쪽지 페이지")} className="flex min-h-11 items-center justify-center gap-5 text-sm font-medium">
          {page > 1 ? <Link href={`/me/messages?box=${box}&page=${page - 1}`}><Copy source={"이전"} /></Link> : null}
          <span className="text-[var(--ui-muted)]">{page} / {Math.max(1, Math.ceil(mailbox.total / DIRECT_MESSAGE_PAGE_SIZE))}</span>
          {page * DIRECT_MESSAGE_PAGE_SIZE < mailbox.total ? <Link href={`/me/messages?box=${box}&page=${page + 1}`}><Copy source={"다음"} /></Link> : null}
        </nav>
      ) : null}
    </main>
  );
}
