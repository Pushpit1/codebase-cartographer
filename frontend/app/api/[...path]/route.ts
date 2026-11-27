import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const configuredBase = process.env.API_BASE_URL?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!configuredBase) {
      return Response.json(
        { detail: "The backend API is not configured for this deployment." },
        { status: 503 },
      );
    }
    let configuredUrl: URL;
    try {
      configuredUrl = new URL(configuredBase);
    } catch {
      return Response.json(
        { detail: "Production API_BASE_URL must be a valid public HTTPS backend URL." },
        { status: 503 },
      );
    }
    if (
      configuredUrl.protocol !== "https:"
      || ["localhost", "127.0.0.1", "::1", "[::1]"].includes(configuredUrl.hostname)
      || configuredUrl.hostname.endsWith(".localhost")
    ) {
      return Response.json(
        { detail: "Production API_BASE_URL must be a public HTTPS backend URL." },
        { status: 503 },
      );
    }
  }
  const base = configuredBase
    ?? process.env.NEXT_PUBLIC_API_BASE
    ?? "http://127.0.0.1:8001";
  const target = new URL(`/api/${path.map(encodeURIComponent).join("/")}`, base);
  target.search = request.nextUrl.search;

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("accept", request.headers.get("accept") ?? "application/json");
  if (process.env.API_TOKEN) headers.set("x-api-key", process.env.API_TOKEN);

  const body = request.method === "GET" || request.method === "HEAD"
    ? undefined
    : Buffer.from(await request.arrayBuffer());
  const response = await fetch(target, {
    method: request.method,
    headers,
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  const responseHeaders = new Headers();
  responseHeaders.set("content-type", response.headers.get("content-type") ?? "application/json");
  return new Response(response.body, { status: response.status, headers: responseHeaders });
}

export const GET = forward;
export const POST = forward;
