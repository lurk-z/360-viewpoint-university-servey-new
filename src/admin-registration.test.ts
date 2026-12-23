import { describe, expect, it } from 'vitest';
import { isRegistrationOrigin, parseRegistrationOrigin, safeAdminRedirect } from './admin-registration';

describe('Admin registration origin restrictions', () => {
  it('requires a canonical HTTPS origin, except local development', () => {
    expect(parseRegistrationOrigin('https://tour.example.test', false)?.origin).toBe('https://tour.example.test');
    expect(parseRegistrationOrigin('https://tour.example.test/admin', false)).toBeNull();
    expect(parseRegistrationOrigin('https://user:password@tour.example.test', false)).toBeNull();
    expect(parseRegistrationOrigin('http://tour.example.test', true)).toBeNull();
    expect(parseRegistrationOrigin('http://localhost:3000', false)).toBeNull();
    expect(parseRegistrationOrigin('http://localhost:3000', true)?.origin).toBe('http://localhost:3000');
  });

  it('requires the HTTPS forwarded scheme and rejects cross-origin submissions', () => {
    const origin = new URL('https://tour.example.test');
    const request = new Headers({ host: origin.host, 'x-forwarded-proto': 'https' });
    expect(isRegistrationOrigin(request, origin)).toBe(true);
    expect(isRegistrationOrigin(request, origin, true)).toBe(false);
    request.set('origin', 'https://elsewhere.example.test');
    expect(isRegistrationOrigin(request, origin, true)).toBe(false);
    request.set('origin', origin.origin);
    expect(isRegistrationOrigin(request, origin, true)).toBe(true);
    request.set('sec-fetch-site', 'cross-site');
    expect(isRegistrationOrigin(request, origin, true)).toBe(false);
    request.delete('sec-fetch-site');
    request.set('x-forwarded-proto', 'http');
    expect(isRegistrationOrigin(request, origin, true)).toBe(false);
  });

  it('only accepts internal protected Admin paths after login', () => {
    expect(safeAdminRedirect('/admin/tour?scene=gate')).toBe('/admin/tour?scene=gate');
    for (const path of ['https://example.test', '//example.test', '/\\example.test', '/adminish',
      '/admin/../../public', '/admin/login', '/admin/register/', '/admin/account']) {
      expect(safeAdminRedirect(path)).toBe('/admin');
    }
  });
});
