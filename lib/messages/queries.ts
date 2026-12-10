import "server-only";
import { getVerifiedAuth } from "@/lib/auth/verified-user";
import { getCommunityUserSummary } from "@/lib/data/community-users";
import { DIRECT_MESSAGE_PAGE_SIZE, type DirectMessage, type MessageBox } from "@/packages/contracts/src/direct-messages";

export type { DirectMessage } from "@/packages/contracts/src/direct-messages";
export type MessageAuth = NonNullable<Awaited<ReturnType<typeof getVerifiedAuth>>>;

export async function getMailbox(box: MessageBox, page: number, auth?: MessageAuth) {
  auth = auth ?? await getVerifiedAuth() ?? undefined;
  if (!auth) throw new Error("로그인이 필요합니다.");
  const received = box === "inbox";
  const [list, unread] = await Promise.all([
    auth.supabase.from("direct_messages")
      .select("id,sender_id,recipient_id,body,created_at,read_at,sender:profiles!direct_messages_sender_id_fkey(nickname),recipient:profiles!direct_messages_recipient_id_fkey(nickname)", { count: "exact" })
      .eq(received ? "recipient_id" : "sender_id", auth.user.id)
      .is(received ? "recipient_deleted_at" : "sender_deleted_at", null)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range((page - 1) * DIRECT_MESSAGE_PAGE_SIZE, page * DIRECT_MESSAGE_PAGE_SIZE - 1),
    getUnreadMessageCount(auth),
  ]);
  if (list.error) throw new Error("쪽지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
  return { messages: (list.data ?? []) as unknown as DirectMessage[], total: list.count ?? 0, unread };
}

export async function getUnreadMessageCount(auth: MessageAuth) {
  const { count, error } = await auth.supabase.from("direct_messages").select("id", { count: "exact", head: true })
    .eq("recipient_id", auth.user.id).is("recipient_deleted_at", null).is("read_at", null);
  if (error) throw new Error("쪽지 수를 불러오지 못했습니다.");
  return count ?? 0;
}

export async function getMessageRecipient(to: string | undefined, viewerId: string) {
  if (!to || to === viewerId) return null;
  const profile = await getCommunityUserSummary(to);
  return profile ? { id: profile.id, nickname: profile.nickname } : null;
}
