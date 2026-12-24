export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  };
  return new Response(JSON.stringify(data), { status, headers });
}

export async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isSameOriginPost(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  if (allowedOrigin && origin === allowedOrigin) {
    return true;
  }

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim().toLowerCase();
  const hostHeader = request.headers.get('host')?.trim().toLowerCase();
  let urlHost = '';
  try {
    urlHost = new URL(request.url).host.toLowerCase();
  } catch {
    urlHost = '';
  }

  return originHost === forwardedHost || originHost === hostHeader || originHost === urlHost;
}
