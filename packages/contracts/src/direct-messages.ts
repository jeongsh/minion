export const DIRECT_MESSAGE_PAGE_SIZE = 20;
export const DIRECT_MESSAGE_POLL_MS = 30_000;
export const DIRECT_MESSAGE_MAX_LENGTH = 2_000;
export const DIRECT_MESSAGES_API_PATH = "/api/mobile/v1/messages";

export const MESSAGE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type MessageBox = "inbox" | "sent";
export type MessageRecipient = { id: string; nickname: string };

export type DirectMessage = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  sender: { nickname: string } | null;
  recipient: { nickname: string } | null;
};

export type MobileMailbox = {
  messages: DirectMessage[];
  total: number;
  unread: number;
  recipient: MessageRecipient | null;
};

export function parseMailboxParams(params: { box?: unknown; page?: unknown; to?: unknown }) {
  const box: MessageBox = params.box === "sent" ? "sent" : "inbox";
  const parsedPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 10000) : 1;
  const to = typeof params.to === "string" && MESSAGE_UUID.test(params.to) ? params.to.toLowerCase() : undefined;
  return { box, page, to };
}
