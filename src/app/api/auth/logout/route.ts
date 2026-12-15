import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, SESSION_COOKIE } from "@/lib/auth";
import { extractClientMeta, logSupportAudit } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const user = await getSessionUser().catch(() => null);
  const { ipAddress, userAgent } = extractClientMeta(request.headers);

  if (user) {
    await logSupportAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "LOGOUT",
      targetType: "User",
      targetId: user.id,
      ipAddress,
      userAgent,
    });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
