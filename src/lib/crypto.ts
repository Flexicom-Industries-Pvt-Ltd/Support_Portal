import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "crypto";

const ENC_PREFIX = "enc:v1:";

function getAppSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "flexicom-support-fallback-dev-key"
  );
}

function deriveAesKey(): Buffer {
  return createHash("sha256").update(getAppSecret(), "utf8").digest();
}

export function encryptSecret(plaintext: string): string {
  if (!plaintext) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(stored: string | null | undefined): string {
  if (!stored) return "";
  if (!stored.startsWith(ENC_PREFIX)) return stored;

  const parts = stored.slice(ENC_PREFIX.length).split(":");
  if (parts.length !== 3) return "";
  const [ivHex, tagHex, dataHex] = parts;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveAesKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey.trim(), "utf8").digest("hex");
}

export function generateAppApiKey(code: string): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
} {
  const prefixSlug = code
    .replace(/[^A-Za-z0-9]/g, "")
    .toLowerCase()
    .slice(0, 6) || "app";
  const secretPart = randomBytes(24).toString("hex");
  const rawKey = `fxs_${prefixSlug}_${secretPart}`;
  return {
    rawKey,
    keyHash: hashApiKey(rawKey),
    keyPrefix: rawKey.slice(0, 14),
  };
}

export function hashTrackingToken(token: string): string {
  return createHash("sha256").update(`track:${token}`, "utf8").digest("hex");
}

export function deriveTrackingToken(ticketRef: string, reporterEmail: string): string {
  return createHmac("sha256", getAppSecret())
    .update(`track:${ticketRef}:${reporterEmail.trim().toLowerCase()}`, "utf8")
    .digest("base64url");
}

export function verifyDerivedTrackingToken(
  providedToken: string | null | undefined,
  ticketRef: string,
  reporterEmail: string
): boolean {
  if (!providedToken) return false;
  const expected = Buffer.from(deriveTrackingToken(ticketRef, reporterEmail), "utf8");
  const actual = Buffer.from(providedToken, "utf8");
  if (expected.length !== actual.length || expected.length === 0) return false;
  return timingSafeEqual(expected, actual);
}

export function signSessionPayload(payloadB64: string): string {
  return createHmac("sha256", getAppSecret())
    .update(payloadB64, "utf8")
    .digest("base64url");
}

export function verifySignedSignature(payloadB64: string, sig: string): boolean {
  const expected = Buffer.from(signSessionPayload(payloadB64), "utf8");
  const actual = Buffer.from(sig || "", "utf8");
  if (expected.length !== actual.length || expected.length === 0) return false;
  return timingSafeEqual(expected, actual);
}

const ALLOWED_SIGS = new Set(["image/png", "image/jpeg", "image/webp"]);
export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;

export function detectSafeImageType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export { ALLOWED_SIGS };
