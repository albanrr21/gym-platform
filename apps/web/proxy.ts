import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { getSubdomainFromHost } from "@/lib/tenancy/subdomain";
import { corsHeaders, isAllowedOrigin } from "@/lib/cors";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const API_RATE_LIMIT = 100;
const API_RATE_WINDOW_MS = 60_000;

function handleApiRequest(request: NextRequest): NextResponse | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (origin && !isAllowedOrigin(origin, host)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: origin ? corsHeaders(origin) : undefined,
    });
  }

  // Global per-IP limit; individual routes (e.g. /api/ai) add stricter ones.
  const ip = getClientIp(request.headers);
  if (!checkRateLimit(`api:ip:${ip}`, API_RATE_LIMIT, API_RATE_WINDOW_MS)) {
    return NextResponse.json(
      { error: "Too many requests. Try again in a minute." },
      {
        status: 429,
        headers: {
          "Retry-After": String(API_RATE_WINDOW_MS / 1000),
          ...(origin ? corsHeaders(origin) : {}),
        },
      },
    );
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const isApi = request.nextUrl.pathname.startsWith("/api/");
  if (isApi) {
    const early = handleApiRequest(request);
    if (early) return early;
  }

  const host = request.headers.get("host");
  const subdomain = getSubdomainFromHost(host);

  // Ensure server components/routes can read the gym subdomain as a request header.
  const requestHeaders = new Headers(request.headers);
  if (subdomain) requestHeaders.set("x-gym-subdomain", subdomain);

  const response = await updateSession(request, requestHeaders);

  // Useful when debugging in the browser/network tab.
  if (subdomain) response.headers.set("x-gym-subdomain", subdomain);

  const origin = request.headers.get("origin");
  if (isApi && origin) {
    for (const [key, value] of Object.entries(corsHeaders(origin))) {
      response.headers.set(key, value);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
