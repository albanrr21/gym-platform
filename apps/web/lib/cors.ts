const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization";

function getRootDomain() {
  const raw = process.env.ROOT_DOMAIN ?? process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  if (!raw) return null;
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[:/].*$/, "");
}

/**
 * Only the app's own frontend may call the API from a browser:
 * - the exact host the request was sent to (same-origin, incl. Vercel previews)
 * - the root domain and any gym subdomain of it, over https
 * - localhost / *.localhost / *.nip.io outside production
 */
export function isAllowedOrigin(origin: string, requestHost: string | null) {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }

  if (requestHost && url.host === requestHost.toLowerCase()) return true;

  const hostname = url.hostname;
  const rootDomain = getRootDomain();
  if (
    rootDomain &&
    url.protocol === "https:" &&
    (hostname === rootDomain || hostname.endsWith(`.${rootDomain}`))
  ) {
    return true;
  }

  if (process.env.NODE_ENV !== "production") {
    return (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".nip.io")
    );
  }

  return false;
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}
