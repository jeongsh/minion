import "server-only";

import { DIRECT_MESSAGE_MAX_LENGTH, MESSAGE_UUID } from "@/packages/contracts/src/direct-messages";
import type { MessageAuth } from "./queries";

type MessageMutationResult = { ok: true } | { ok: false; error: string; status: 400 | 404 | 500 };

export async function sendMessage(auth: MessageAuth, input: { recipientId?: unknown; body?: unknown } | null): Promise<MessageMutationResult> {
  if (typeof input?.body !== "string" || typeof input?.recipientId !== "string" || !MESSAGE_UUID.test(input.recipientId)) {
    return { ok: false, error: "받는 사람을 확인해주세요.", status: 400 };
  }
  const recipientId = input.recipientId.toLowerCase();
  const body = input.body.trim();
  if (!body || [...body].length > DIRECT_MESSAGE_MAX_LENGTH) return { ok: false, error: "쪽지는 1자부터 2,000자까지 입력해주세요.", status: 400 };
  if (recipientId === auth.user.id) return { ok: false, error: "자신에게는 쪽지를 보낼 수 없습니다.", status: 400 };

  const { error } = await auth.supabase.from("direct_messages").insert({ recipient_id: recipientId, body });
  if (!error) return { ok: true };
  if (error.code === "P0001") return { ok: false, error: error.message, status: 400 };
  if (error.code === "23503") return { ok: false, error: "받는 사람을 찾을 수 없습니다.", status: 404 };
  console.error("[messages] send failed", error.code);
  return { ok: false, error: "쪽지를 보내지 못했습니다. 다시 시도해주세요.", status: 500 };
}

export async function updateMessage(auth: MessageAuth, input: { id?: unknown; operation?: unknown } | null): Promise<MessageMutationResult> {
  if (typeof input?.id !== "string" || !MESSAGE_UUID.test(input.id) || (input.operation !== "read" && input.operation !== "delete")) {
    return { ok: false, error: "쪽지를 확인해주세요.", status: 400 };
  }
  const { data: message, error: readError } = await auth.supabase.from("direct_messages")
    .select("sender_id, recipient_id, sender_deleted_at, recipient_deleted_at").eq("id", input.id).maybeSingle();
  const notFound = { ok: false, error: "쪽지를 찾을 수 없습니다.", status: 404 } as const;
  if (readError || !message) return notFound;
  const received = message.recipient_id === auth.user.id;
  if ((received ? message.recipient_deleted_at : message.sender_deleted_at) || (input.operation === "read" && !received)) return notFound;
  const column = input.operation === "read" ? "read_at" : received ? "recipient_deleted_at" : "sender_deleted_at";
  const { error } = await auth.supabase.from("direct_messages").update({ [column]: new Date().toISOString() }).eq("id", input.id);
  if (error) return { ok: false, error: "쪽지 상태를 변경하지 못했습니다. 다시 시도해주세요.", status: 500 };
  return { ok: true };
}
