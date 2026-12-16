import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  deriveTrackingToken,
  detectSafeImageType,
  encryptSecret,
  generateAppApiKey,
  hashApiKey,
  verifyDerivedTrackingToken,
} from "@/lib/crypto";
import { resolvePublicBaseUrl } from "@/lib/url";

describe("Support Portal crypto & validation helpers", () => {
  it("encrypts and decrypts secrets using AES-256-GCM", () => {
    const plain = "my-zoho-app-pass-2026!";
    const enc = encryptSecret(plain);
    expect(enc).toMatch(/^enc:v1:/);
    expect(enc).not.toContain(plain);
    expect(decryptSecret(enc)).toBe(plain);
  });

  it("generates verifiable app API keys and hashes them consistently", () => {
    const key = generateAppApiKey("PLEXI_ERP");
    expect(key.rawKey).toMatch(/^fxs_plexie_/);
    expect(hashApiKey(key.rawKey)).toBe(key.keyHash);
  });

  it("derives and timing-safe verifies tracking tokens per ticketRef & email", () => {
    const t = deriveTrackingToken("SUP-2026-0001", "Alice@Flexicom.com");
    expect(verifyDerivedTrackingToken(t, "SUP-2026-0001", "alice@flexicom.com")).toBe(true);
    expect(verifyDerivedTrackingToken(t, "SUP-2026-0002", "alice@flexicom.com")).toBe(false);
    expect(verifyDerivedTrackingToken("bad-token", "SUP-2026-0001", "alice@flexicom.com")).toBe(false);
  });

  it("validates PNG magic bytes and rejects arbitrary non-image buffers", () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectSafeImageType(pngHeader)).toEqual({ ext: "png", mime: "image/png" });
    expect(detectSafeImageType(Buffer.from("<script>alert(1)</script>"))).toBeNull();
  });

  it("resolves forwarded Vercel origin before falling back to localhost", () => {
    const hdrs = new Headers({
      "x-forwarded-host": "support-portal-xi.vercel.app",
      "x-forwarded-proto": "https",
    });
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3001";
    expect(resolvePublicBaseUrl(hdrs)).toBe("https://support-portal-xi.vercel.app");

    process.env.NEXT_PUBLIC_APP_URL = "https://support.flexicom.in/";
    expect(resolvePublicBaseUrl(hdrs)).toBe("https://support.flexicom.in");
    delete process.env.NEXT_PUBLIC_APP_URL;
  });
});
