import { NextRequest } from 'next/server';
import { proxyBackendRequest } from '../../lib/backend-proxy';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handleProxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const targetPath = `/${(path || []).join('/')}`;
  return proxyBackendRequest(request, targetPath);
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
export const OPTIONS = handleProxy;
export const HEAD = handleProxy;
