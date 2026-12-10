"use server";

import { revalidatePath } from "next/cache";
import { getVerifiedAuth } from "@/lib/auth/verified-user";
import { sendMessage, updateMessage } from "@/lib/messages/mutations";

type Result = { ok: true } | { ok: false; error: string };

export async function sendMessageAction(input: { recipientId: string; body: string }): Promise<Result> {
  const auth = await getVerifiedAuth();
  if (!auth) return { ok: false, error: "로그인이 필요합니다." };
  const result = await sendMessage(auth, input);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/me/messages");
  return result;
}

export async function updateMessageAction(input: { id: string; operation: "read" | "delete" }): Promise<Result> {
  const auth = await getVerifiedAuth();
  if (!auth) return { ok: false, error: "로그인이 필요합니다." };
  const result = await updateMessage(auth, input);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/me/messages");
  return result;
}
