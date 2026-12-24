export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    ...extraHeaders,
  };
  return new Response(JSON.stringify(data), { status, headers });
}

export async function parseJsonBody(
  request: Request,
  maxBytes = 16384,
): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get('content-type') ?? '';
  const mediaType = contentType.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return null;
  }

  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && contentLength.trim() !== '') {
    const parsedLength = Number(contentLength.trim());
    if (!Number.isFinite(parsedLength) || parsedLength < 0 || parsedLength > maxBytes) {
      return null;
    }
  }

  try {
    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      return null;
    }
    const body = JSON.parse(text) as unknown;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isSameOriginPost(request: Request): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const allowedOrigins = new Set<string>();
  const addAllowedOrigin = (raw: string): void => {
    try {
      const parsed = new URL(raw);
      if (parsed.origin && parsed.origin !== 'null') {
        allowedOrigins.add(parsed.origin);
      }
    } catch {
      // ignore malformed origin
    }
  };

  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim() ?? '';
  if (allowedOrigin) {
    addAllowedOrigin(allowedOrigin);
  }

  let urlProtocol = '';
  try {
    const parsedUrl = new URL(request.url);
    if (parsedUrl.origin && parsedUrl.origin !== 'null') {
      allowedOrigins.add(parsedUrl.origin);
    }
    urlProtocol = parsedUrl.protocol.replace(/:$/, '').toLowerCase();
  } catch {
    // ignore malformed request.url
  }

  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
  const proto = forwardedProto || urlProtocol;
  if (proto === 'http' || proto === 'https') {
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim().toLowerCase();
    if (forwardedHost) addAllowedOrigin(`${proto}://${forwardedHost}`);

    const hostHeader = request.headers.get('host')?.trim().toLowerCase();
    if (hostHeader) addAllowedOrigin(`${proto}://${hostHeader}`);
  }

  const rawOrigin = request.headers.get('origin');
  if (rawOrigin !== null) {
    const origin = rawOrigin.trim();
    if (!origin) return false;
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      return false;
    }
    if (!parsedOrigin.origin || parsedOrigin.origin === 'null') return false;
    return allowedOrigins.has(parsedOrigin.origin);
  }

  const rawReferer = request.headers.get('referer');
  if (rawReferer !== null) {
    const referer = rawReferer.trim();
    if (!referer) return false;
    let parsedReferer: URL;
    try {
      parsedReferer = new URL(referer);
    } catch {
      return false;
    }
    if (!parsedReferer.origin || parsedReferer.origin === 'null') return false;
    return allowedOrigins.has(parsedReferer.origin);
  }

  return true;
}

export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0].trim();
    if (first) return first.slice(0, 64);
  }

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first.slice(0, 64);
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  return 'unknown';
}
