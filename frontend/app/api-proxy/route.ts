import { NextRequest } from 'next/server';
import { proxyBackendRequest } from '../lib/backend-proxy';

export const dynamic = 'force-dynamic';

async function handleRootProxy(request: NextRequest) {
  return proxyBackendRequest(request, '/');
}

export const GET = handleRootProxy;
export const POST = handleRootProxy;
export const PUT = handleRootProxy;
export const PATCH = handleRootProxy;
export const DELETE = handleRootProxy;
export const OPTIONS = handleRootProxy;
export const HEAD = handleRootProxy;
