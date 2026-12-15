import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { UserRole } from "@/generated/prisma";
import { signSessionPayload, verifySignedSignature } from "@/lib/crypto";

export const SESSION_COOKIE = "sp_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  designation: string | null;
}

interface TokenPayload {
  uid: string;
  exp: number;
}

export function createSessionToken(userId: string): string {
  const payload: TokenPayload = {
    uid: userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signSessionPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function parseSessionToken(token: string | undefined): TokenPayload | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!verifySignedSignature(payloadB64, sig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as TokenPayload;
    if (!parsed.uid || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const parsed = parseSessionToken(raw);
  if (!parsed) return null;

  const user = await db.user.findUnique({
    where: { id: parsed.uid },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      designation: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    designation: user.designation,
  };
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export function canRespondToTickets(role: UserRole): boolean {
  return role === "SUPERADMIN" || role === "IT_ADMIN" || role === "SUPPORT_AGENT";
}

export function canManagePortalSettings(role: UserRole): boolean {
  return role === "SUPERADMIN" || role === "IT_ADMIN";
}

export function getCookieMaxAge(): number {
  return SESSION_TTL_SECONDS;
}
