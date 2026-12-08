import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_COOKIE_NAME,
  decodeJwtPayload,
  getAllowedRolesForPath,
  getDashboardForRole,
  isJwtExpired,
  isPublicRoute,
} from './app/lib/routes';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/uploads') ||
    pathname.startsWith('/images') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value ?? null;
  const payload = token ? decodeJwtPayload(token) : null;
  const isAuthenticated = Boolean(
    token && payload && !isJwtExpired(payload) && payload.role,
  );

  if (isPublicRoute(pathname)) {
    if (isAuthenticated && payload?.role) {
      return NextResponse.redirect(
        new URL(getDashboardForRole(payload.role), request.url),
      );
    }
    return NextResponse.next();
  }

  if (!isAuthenticated || !payload?.role) {
    const loginUrl = new URL('/auth/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(AUTH_COOKIE_NAME);
    }
    return response;
  }

  const allowedRoles = getAllowedRolesForPath(pathname);
  if (!allowedRoles || !allowedRoles.includes(payload.role)) {
    return NextResponse.redirect(
      new URL(getDashboardForRole(payload.role), request.url),
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.json).*)'],
};
