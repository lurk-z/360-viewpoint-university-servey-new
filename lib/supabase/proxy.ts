import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getPublicSupabaseConfig } from './env';

export async function refreshSupabaseSession(request: NextRequest): Promise<NextResponse> {
  const config = getPublicSupabaseConfig();
  if (!config) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const scheme = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookieOptions: { secure: (scheme ?? request.nextUrl.protocol.replace(':', '')) === 'https' },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      }
    }
  });

  const { data } = await supabase.auth.getClaims();
  const isLogin = request.nextUrl.pathname === '/admin/login';
  const publicAuthPage = isLogin || request.nextUrl.pathname === '/admin/register' || request.nextUrl.pathname === '/admin/forgot-password';
  if (!data?.claims?.sub && !publicAuthPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/admin/login';
    loginUrl.search = '';
    loginUrl.searchParams.set('next', request.nextUrl.pathname);
    const redirect = NextResponse.redirect(loginUrl, request.method === 'POST' ? 303 : 307);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  if (data?.claims?.sub && isLogin && request.method === 'GET' && !request.nextUrl.searchParams.has('notice')) {
    // A deleted identity's previously-issued token must not redirect in a loop from the login page.
    const { data: current, error } = await supabase.auth.getUser();
    if (error || !current.user) return response;
    const adminUrl = request.nextUrl.clone();
    adminUrl.pathname = '/admin';
    adminUrl.search = '';
    const redirect = NextResponse.redirect(adminUrl);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}
