import { signOut } from 'next-auth/react';

/**
 * Clears all Admin JWT tokens, cookies, localStorage user data, and NextAuth session,
 * then forces a clean redirect to /admin/login so the user can re-authenticate.
 */
export async function forceAdminLogout(redirectUrl = '/admin/login') {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('trendline_admin_token') || localStorage.getItem('admin_token')
      : null;

  try {
    await fetch('/api/v1/auth/logout', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
  } catch {}

  if (typeof document !== 'undefined') {
    const expire = 'expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    document.cookie = `token=; path=/; ${expire}`;
    document.cookie = `trendline_token=; path=/; ${expire}`;
    document.cookie = `next-auth.session-token=; path=/; ${expire}`;
    if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      document.cookie = `__Secure-next-auth.session-token=; path=/; ${expire} Secure;`;
    }
  }

  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('trendline_admin_token');
      localStorage.removeItem('admin_token');
      localStorage.removeItem('trendline_admin_user');
    } catch {}
  }

  try {
    await signOut({ redirect: false });
  } catch {}

  if (typeof window !== 'undefined') {
    window.location.href = redirectUrl;
  }
}
