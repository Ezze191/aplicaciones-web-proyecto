import { NextRequest } from 'next/server';
import { proxyBackendRequest } from '../../lib/backend-proxy';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handleUploadsProxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const targetPath = `/uploads/${(path || []).join('/')}`;
  return proxyBackendRequest(request, targetPath);
}

export const GET = handleUploadsProxy;
export const HEAD = handleUploadsProxy;
