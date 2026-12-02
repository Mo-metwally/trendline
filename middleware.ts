import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const AUTH_COOKIE_NAMES = [
  'token',
  'trendline_token',
  'next-auth.session-token',
  '__Secure-next-auth.session-token',
];

function clearStaleAuthCookies(response: NextResponse) {
  for (const name of AUTH_COOKIE_NAMES) {
    response.cookies.set(name, '', { path: '/', maxAge: 0 });
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. If someone accesses /login, redirect permanently to /admin/login
  if (pathname === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/admin/login';
    return NextResponse.redirect(url);
  }

  // Check for candidate session token in cookies
  const hasAnyAuthCookie = AUTH_COOKIE_NAMES.some((name) => Boolean(request.cookies.get(name)?.value));

  let isAuthenticated = false;
  let hadStaleCookie = false;

  if (hasAnyAuthCookie) {
    const port = process.env.PORT || '3000';
    const candidateVerifyUrls = Array.from(
      new Set([
        `http://127.0.0.1:${port}/api/v1/auth/me`,
        `http://localhost:${port}/api/v1/auth/me`,
        `http://[::1]:${port}/api/v1/auth/me`,
        new URL('/api/v1/auth/me', request.url).toString(),
      ])
    );

    let verified = false;
    for (const verifyUrl of candidateVerifyUrls) {
      try {
        const verifyRes = await fetch(verifyUrl, {
          method: 'GET',
          headers: {
            cookie: request.headers.get('cookie') || '',
          },
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });

        if (verifyRes.ok) {
          isAuthenticated = true;
          verified = true;
          break;
        }
        if (verifyRes.status === 401 || verifyRes.status === 403) {
          hadStaleCookie = true;
          verified = true;
          break;
        }
      } catch {
        // Try next candidate internal URL
      }
    }

    if (!verified) {
      hadStaleCookie = true;
    }
  }

  // 2. Admin Login page rules:
  if (pathname === '/admin/login') {
    if (isAuthenticated) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin';
      return NextResponse.redirect(url);
    }
    const res = NextResponse.next();
    return hadStaleCookie ? clearStaleAuthCookies(res) : res;
  }

  // 3. Protected /admin routes rules:
  if (pathname.startsWith('/admin')) {
    if (!isAuthenticated) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin/login';
      const res = NextResponse.redirect(url);
      return hadStaleCookie ? clearStaleAuthCookies(res) : res;
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/login'],
};
