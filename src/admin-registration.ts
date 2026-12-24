const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

export function parseRegistrationOrigin(value: string | undefined, dev: boolean): URL | null {
  if (!value) return null;
  try {
    const origin = new URL(value.trim());
    if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) return null;
    if (origin.protocol === 'https:' || (dev && origin.protocol === 'http:' && loopbackHosts.has(origin.hostname))) {
      return origin;
    }
  } catch {
    return null;
  }
  return null;
}

/** Only use forwarded headers from the deployment's trusted reverse proxy. */
export function isRegistrationOrigin(headers: Pick<Headers, 'get'>, configured: URL, post = false): boolean {
  const host = headers.get('x-forwarded-host')?.split(',')[0]?.trim() || headers.get('host');
  const scheme = headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const localHttp = configured.protocol === 'http:' && loopbackHosts.has(configured.hostname);
  if (host?.toLowerCase() !== configured.host || (scheme ?? (localHttp ? 'http' : undefined)) !== configured.protocol.slice(0, -1)) return false;
  return !post || (headers.get('origin') === configured.origin && headers.get('sec-fetch-site') !== 'cross-site');
}

export function safeAdminRedirect(value: string): string {
  if (!value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return '/admin';
  try {
    const url = new URL(value, 'https://admin.local');
    if (url.origin !== 'https://admin.local' || (url.pathname !== '/admin' && !url.pathname.startsWith('/admin/'))) return '/admin';
    if (['/admin/login', '/admin/register', '/admin/account', '/admin/forgot-password'].includes(url.pathname.replace(/\/$/, ''))) return '/admin';
    return url.pathname + url.search;
  } catch {
    return '/admin';
  }
}

export const ADMIN_ACCESS_MIGRATION = '202612230001';
export const ADMIN_ACCOUNT_MANAGEMENT_MIGRATION = '202612240002';
export const ADMIN_ACCOUNT_MANAGER_MIGRATION = '202612240004';

export function isAdminAccessStatus(value: unknown): value is AdminAccessRequest['status'] {
  return value === 'pending' || value === 'approved' || value === 'rejected' || value === 'revoked';
}

export interface AdminAccessRequest {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly status: 'pending' | 'approved' | 'rejected' | 'revoked';
  readonly createdAt: string;
  readonly decidedAt: string | null;
}
