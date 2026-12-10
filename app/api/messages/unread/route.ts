import { NextResponse } from "next/server";
import { getVerifiedAuth } from "@/lib/auth/verified-user";
import { getUnreadMessageCount } from "@/lib/messages/queries";

export async function GET() {
  const auth = await getVerifiedAuth();
  if (!auth) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try {
    const count = await getUnreadMessageCount(auth);
    return NextResponse.json({ count }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "쪽지 수를 불러오지 못했습니다." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
