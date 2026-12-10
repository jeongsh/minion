import { sendMessage, updateMessage } from "@/lib/messages/mutations";
import { getMailbox, getMessageRecipient, getUnreadMessageCount } from "@/lib/messages/queries";
import { mobileError, mobileSuccess } from "@/lib/mobile/api-response";
import { getMobileAuth } from "@/lib/mobile/auth";
import { parseMailboxParams, type MobileMailbox } from "@/packages/contracts/src/direct-messages";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

function errorResponse(...args: Parameters<typeof mobileError>) {
  const response = mobileError(...args);
  response.headers.set("Cache-Control", headers["Cache-Control"]);
  return response;
}

export async function GET(request: Request) {
  const auth = await getMobileAuth(request);
  if (!auth) return errorResponse("UNAUTHENTICATED", "로그인이 필요합니다.", 401);
  const params = new URL(request.url).searchParams;
  const countOnly = params.get("unread") === "1";
  try {
    if (countOnly) return mobileSuccess({ count: await getUnreadMessageCount(auth) }, { headers });
    const { box, page, to } = parseMailboxParams({ box: params.get("box"), page: params.get("page"), to: params.get("to") });
    const [mailbox, recipient] = await Promise.all([getMailbox(box, page, auth), getMessageRecipient(to, auth.user.id)]);
    return mobileSuccess<MobileMailbox>({ ...mailbox, recipient }, { headers });
  } catch {
    return errorResponse("INTERNAL", countOnly ? "쪽지 수를 불러오지 못했습니다." : "쪽지를 불러오지 못했습니다.", 503);
  }
}

async function mutate(request: Request, action: typeof sendMessage | typeof updateMessage) {
  const auth = await getMobileAuth(request);
  if (!auth) return errorResponse("UNAUTHENTICATED", "로그인이 필요합니다.", 401);
  const body = await request.json().catch(() => null);
  const result = await action(auth, body);
  if (result.ok) return mobileSuccess(result, { headers });
  const code = result.status === 400 ? "BAD_REQUEST" : result.status === 404 ? "NOT_FOUND" : "INTERNAL";
  return errorResponse(code, result.error, result.status);
}

export async function POST(request: Request) {
  return mutate(request, sendMessage);
}

export async function PATCH(request: Request) {
  return mutate(request, updateMessage);
}
