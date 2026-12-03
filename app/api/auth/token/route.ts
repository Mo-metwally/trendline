import { NextResponse, connection } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../[...nextauth]/route';
import jwt from 'jsonwebtoken';

export async function GET(request: Request) {
  try {
    await connection();
    const session = await getServerSession(authOptions);

    if (!session || !session.user || !(session.user as any).session_id) {
      return NextResponse.json(
        { success: false, message: 'No active session found' },
        { status: 401 }
      );
    }

    const jwtSecret =
      process.env.JWT_SECRET_KEY ||
      'super_secure_trendline_jwt_secret_key_2026_change_in_production';

    let backendToken = (session.user as any).backendToken || (session.user as any).token;
    const sessionId = (session.user as any).session_id;

    // Verify existing backendToken; if missing or expired, issue a fresh one with the active session_id
    let isValidBackendToken = false;
    if (backendToken && typeof backendToken === 'string') {
      try {
        const verified = jwt.verify(backendToken, jwtSecret) as any;
        isValidBackendToken = Boolean(verified?.session_id && verified.session_id === sessionId);
      } catch {
        isValidBackendToken = false;
      }
    }

    if (!isValidBackendToken) {
      backendToken = jwt.sign(
        {
          id: (session.user as any).id,
          email: session.user.email,
          role: (session.user as any).role,
          session_id: sessionId,
        },
        jwtSecret,
        {
          expiresIn: (process.env.JWT_EXPIRE_TIME || '30d') as any,
        }
      );
    }

    // Verify directly against PostgreSQL in-process (avoids public URL / hairpin NAT timeouts on production)
    const { initDb } = require('@/src/serverApp');
    const { AdminUser } = require('@/src/models');
    await initDb();

    const userId = (session.user as any).id;
    const userEmail = session.user.email ? String(session.user.email).toLowerCase().trim() : null;
    const admin = userId
      ? await AdminUser.findByPk(userId, { attributes: ['id', 'is_active', 'session_id', 'active_sessions'] })
      : userEmail
      ? await AdminUser.findOne({ where: { email: userEmail }, attributes: ['id', 'is_active', 'session_id', 'active_sessions'] })
      : null;

    const activeSessions = Array.isArray(admin?.active_sessions) ? admin.active_sessions : [];
    const isValidSession =
      admin &&
      admin.is_active &&
      (activeSessions.some((s: any) => String(s) === String(sessionId)) ||
        (admin.session_id && String(admin.session_id) === String(sessionId)));

    if (!isValidSession) {
      return NextResponse.json(
        { success: false, message: 'Session invalidated or expired' },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      token: backendToken,
      user: session.user,
    });

    // Set client-accessible cookies
    response.cookies.set('trendline_token', backendToken, {
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
      sameSite: 'lax',
    });
    response.cookies.set('token', backendToken, {
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
      sameSite: 'lax',
    });

    return response;
  } catch (error: any) {
    console.error('Error in /api/auth/token:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Server error' },
      { status: 500 }
    );
  }
}
