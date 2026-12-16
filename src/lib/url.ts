function isLocalhostUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url.trim());
}

/**
 * Resolves the canonical public origin for email links & tracking URLs.
 * Prefers explicit non-local NEXT_PUBLIC_APP_URL, then incoming request host headers,
 * then Vercel deployment env vars, and finally http://localhost:3001.
 */
export function resolvePublicBaseUrl(hdrs?: Headers | null): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured && !isLocalhostUrl(configured)) {
    return configured;
  }

  if (hdrs) {
    const rawHost =
      hdrs.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      hdrs.get("host")?.split(",")[0]?.trim() ||
      "";
    if (rawHost) {
      const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost);
      const rawProto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto = rawProto || (isLocalHost ? "http" : "https");
      return `${proto}://${rawHost}`;
    }
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim().replace(/\/+$/, "");
  if (vercelProd) {
    return vercelProd.startsWith("http") ? vercelProd : `https://${vercelProd}`;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim().replace(/\/+$/, "");
  if (vercelUrl) {
    return vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`;
  }

  return configured || "http://localhost:3001";
}
