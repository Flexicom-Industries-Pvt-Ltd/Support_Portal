import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError } from "@/lib/api-response";
import { createSessionToken, getCookieMaxAge, SESSION_COOKIE } from "@/lib/auth";
import { extractClientMeta, logSupportAudit } from "@/lib/audit";

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: NextRequest) {
  const { ipAddress, userAgent } = extractClientMeta(request.headers);
  try {
    const body = await request.json().catch(() => null);
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Invalid credentials.", 400);
    }

    const email = parsed.data.email.toLowerCase();
    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      return apiError("Invalid email or password.", 401);
    }
    if (!user.isActive) {
      return apiError("Account is deactivated. Contact IT Administrator.", 403);
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      await logSupportAudit({
        userId: user.id,
        actorEmail: email,
        action: "LOGIN_FAILED",
        targetType: "User",
        targetId: user.id,
        ipAddress,
        userAgent,
      });
      return apiError("Invalid email or password.", 401);
    }

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = createSessionToken(user.id);
    await logSupportAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "LOGIN_SUCCESS",
      targetType: "User",
      targetId: user.id,
      ipAddress,
      userAgent,
    });

    const res = NextResponse.json({
      ok: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: getCookieMaxAge(),
    });
    return res;
  } catch (err) {
    console.error("[Login API] Error:", err);
    return apiError("Authentication failed.", 500);
  }
}
