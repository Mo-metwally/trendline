import NextAuth, { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import jwt from 'jsonwebtoken';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Trendline Admin Credentials',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: CONTACT_EMAIL },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const candidateUrls = [
          'http://127.0.0.1:3000',
          'http://localhost:3000',
          process.env.INTERNAL_API_URL,
          process.env.NEXTAUTH_URL,
          process.env.BASE_URL,
          'http://127.0.0.1:5000',
          'http://localhost:5000',
        ].filter(Boolean) as string[];

        // Remove duplicates
        const uniqueUrls = Array.from(new Set(candidateUrls));

        for (const baseUrl of uniqueUrls) {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);

            const res = await fetch(`${baseUrl}/api/v1/auth/nextauth-verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: credentials.email.trim(),
                password: credentials.password,
              }),
              signal: controller.signal,
            });

            clearTimeout(timeoutId);

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              console.warn(`Auth failed on ${baseUrl}:`, errData);
              return null;
            }

            const user = await res.json();
            if (user && user.id) {
              return user;
            }
          } catch (error: any) {
            console.warn(`Attempt to authenticate via ${baseUrl} failed:`, error?.message || error);
            // Continue to next candidate URL
          }
        }

        return null;
      },
    }),
  ],
  // Always use standard `next-auth.session-token` so HTTP/reverse-proxy never rejects `__Secure-` prefix
  useSecureCookies: false,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: '/admin/login',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.preferred_lang = (user as any).preferred_lang;
        token.session_id = (user as any).session_id;
        token.backendToken = (user as any).token;
      }

      // Ensure backendToken stays valid whenever NextAuth sliding session is active
      const jwtSecret =
        process.env.JWT_SECRET_KEY ||
        'super_secure_trendline_jwt_secret_key_2026_change_in_production';
      let needsRefresh = !token.backendToken;
      if (token.backendToken && typeof token.backendToken === 'string') {
        try {
          const verified = jwt.verify(token.backendToken, jwtSecret) as any;
          if (!verified?.session_id || verified.session_id !== token.session_id) {
            needsRefresh = true;
          }
        } catch {
          needsRefresh = true;
        }
      }
      if (needsRefresh && (token.id || token.email) && token.session_id) {
        token.backendToken = jwt.sign(
          {
            id: token.id,
            email: token.email,
            role: token.role,
            session_id: token.session_id,
          },
          jwtSecret,
          { expiresIn: (process.env.JWT_EXPIRE_TIME || '30d') as any }
        );
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).preferred_lang = token.preferred_lang;
        (session.user as any).session_id = token.session_id;
        (session.user as any).backendToken = token.backendToken;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET || 'super_secure_nextauth_secret_key_2026',
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
