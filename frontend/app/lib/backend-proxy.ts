import { NextRequest, NextResponse } from 'next/server';

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'connection',
  'content-length',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'accept-encoding',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
]);

/**
 * Resolves the target backend base URL for server-side Next.js API proxy requests.
 */
export function resolveServerBackendUrl(): string {
  const explicitUrl =
    process.env.BACKEND_URL?.trim() ||
    process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  if (explicitUrl) {
    return explicitUrl.replace(/\/+$/, '');
  }

  const rawIp = process.env.NEXT_PUBLIC_BACKEND_IP?.trim() || 'localhost';
  const port = process.env.NEXT_PUBLIC_BACKEND_PORT?.trim() || '3000';

  if (rawIp.startsWith('http://') || rawIp.startsWith('https://')) {
    return rawIp.replace(/\/+$/, '');
  }

  const cleanedHost = rawIp.replace(/\/+$/, '');
  if (cleanedHost.endsWith('.vercel.app')) {
    return `https://${cleanedHost}`;
  }

  const protocol = port === '443' ? 'https' : 'http';
  if ((protocol === 'https' && port === '443') || (protocol === 'http' && port === '80')) {
    return `${protocol}://${cleanedHost}`;
  }

  return `${protocol}://${cleanedHost}:${port}`;
}

/**
 * Forwards an incoming Next.js request to the NestJS backend, preserving headers, query, and body.
 */
export async function proxyBackendRequest(
  request: NextRequest,
  targetPath: string,
): Promise<NextResponse> {
  const backendBaseUrl = resolveServerBackendUrl();
  const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  const targetUrl = `${backendBaseUrl}${normalizedPath}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwardHeaders.set(key, value);
    }
  });

  const incomingHost = request.headers.get('host');
  if (incomingHost) {
    forwardHeaders.set('x-forwarded-host', incomingHost);
  }
  forwardHeaders.set(
    'x-forwarded-proto',
    request.nextUrl.protocol.replace(':', '') || 'https',
  );

  const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();
  if (bypassSecret && !forwardHeaders.has('x-vercel-protection-bypass')) {
    forwardHeaders.set('x-vercel-protection-bypass', bypassSecret);
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = new Headers();
    upstreamResponse.headers.forEach((value, key) => {
      if (!HOP_BY_HOP_RESPONSE_HEADERS.has(key.toLowerCase())) {
        responseHeaders.append(key, value);
      }
    });

    return new NextResponse(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Error de red';
    return NextResponse.json(
      {
        message: 'No se pudo conectar con el servidor backend.',
        detail,
      },
      { status: 502 },
    );
  }
}
