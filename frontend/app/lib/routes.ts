export type AppUserRole =
  | 'ROLE_ADMIN'
  | 'ROLE_SUPERVISOR'
  | 'ROLE_CREW'
  | 'ROLE_CITIZEN';

export const AUTH_COOKIE_NAME = 'siu_access_token';

export const PUBLIC_ROUTES = new Set(['/', '/auth/login', '/registro']);

export const PROTECTED_ROUTE_RULES: Array<{
  prefix: string;
  allowedRoles: AppUserRole[];
}> = [
  {
    prefix: '/dashboard-admins',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_SUPERVISOR'],
  },
  {
    prefix: '/dashboard-tecnicos',
    allowedRoles: ['ROLE_CREW', 'ROLE_ADMIN'],
  },
  {
    prefix: '/dashboard-ciudadano',
    allowedRoles: ['ROLE_CITIZEN', 'ROLE_ADMIN'],
  },
  {
    prefix: '/reportar',
    allowedRoles: ['ROLE_CITIZEN', 'ROLE_ADMIN'],
  },
  {
    prefix: '/mis-reportes',
    allowedRoles: ['ROLE_CITIZEN', 'ROLE_ADMIN'],
  },
];

export function isPublicRoute(pathname: string): boolean {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';
  return PUBLIC_ROUTES.has(normalized);
}

export function getAllowedRolesForPath(pathname: string): AppUserRole[] | null {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';
  for (const rule of PROTECTED_ROUTE_RULES) {
    if (
      normalized === rule.prefix ||
      normalized.startsWith(`${rule.prefix}/`)
    ) {
      return rule.allowedRoles;
    }
  }
  return null;
}

export function getDashboardForRole(role?: string | null): string {
  switch (role) {
    case 'ROLE_ADMIN':
    case 'ROLE_SUPERVISOR':
      return '/dashboard-admins';
    case 'ROLE_CREW':
      return '/dashboard-tecnicos';
    case 'ROLE_CITIZEN':
      return '/dashboard-ciudadano';
    default:
      return '/auth/login';
  }
}

export interface DecodedJwtPayload {
  sub?: string;
  email?: string;
  role?: AppUserRole;
  exp?: number;
  iat?: number;
}

export function decodeJwtPayload(token: string): DecodedJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '=',
    );
    const json = atob(padded);
    return JSON.parse(json) as DecodedJwtPayload;
  } catch {
    return null;
  }
}

export function isJwtExpired(
  payload: DecodedJwtPayload | null,
  skewMs = 3_000,
): boolean {
  if (!payload || typeof payload.exp !== 'number') return true;
  return Date.now() >= payload.exp * 1000 - skewMs;
}
