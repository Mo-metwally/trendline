const jwt = require('jsonwebtoken');
const { decode: decodeNextAuthJwt } = require('next-auth/jwt');
const { AdminUser } = require('../models');

function parseCookieHeader(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  });
  return cookies;
}

function isSessionValid(admin, tokenSessionId) {
  if (!admin || !admin.is_active || !tokenSessionId) return false;
  const sid = String(tokenSessionId);
  const sessions = Array.isArray(admin.active_sessions) ? admin.active_sessions : [];
  if (sessions.some((s) => String(s) === sid)) return true;
  if (admin.session_id && String(admin.session_id) === sid) return true;
  return false;
}

const authMiddleware = async (req, res, next) => {
  const jwtSecret =
    process.env.JWT_SECRET_KEY ||
    'super_secure_trendline_jwt_secret_key_2026_change_in_production';
  const nextAuthSecret =
    process.env.NEXTAUTH_SECRET || 'super_secure_nextauth_secret_key_2026';

  const rawCookies = {
    ...parseCookieHeader(req.headers.cookie),
    ...(req.cookies || {}),
  };

  // 1. Collect candidate backend JWT tokens (Authorization Bearer + cookies)
  const candidateTokens = [];
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    candidateTokens.push(req.headers.authorization.split(' ')[1]);
  }
  if (rawCookies.trendline_token) candidateTokens.push(rawCookies.trendline_token);
  if (rawCookies.token) candidateTokens.push(rawCookies.token);

  let lastJwtError = null;

  for (const rawCandidate of candidateTokens) {
    if (!rawCandidate) continue;
    const cleaned = String(rawCandidate).replace(/^["']|["']$/g, '').trim();
    if (!cleaned || cleaned === 'undefined' || cleaned === 'null') continue;

    try {
      const decoded = jwt.verify(cleaned, jwtSecret);
      if (!decoded || !decoded.session_id) {
        lastJwtError = new Error('Token missing session_id');
        continue;
      }

      const admin = decoded.id
        ? await AdminUser.findByPk(decoded.id, {
            attributes: ['id', 'full_name', 'email', 'role', 'preferred_lang', 'is_active', 'session_id', 'active_sessions'],
          })
        : decoded.email
        ? await AdminUser.findOne({
            where: { email: String(decoded.email).toLowerCase().trim() },
            attributes: ['id', 'full_name', 'email', 'role', 'preferred_lang', 'is_active', 'session_id', 'active_sessions'],
          })
        : null;

      if (isSessionValid(admin, decoded.session_id)) {
        req.user = admin;
        req.currentSessionId = String(decoded.session_id);
        return next();
      }
      lastJwtError = new Error('Session expired or invalidated');
    } catch (err) {
      lastJwtError = err;
    }
  }

  // 2. Fallback: Verify NextAuth encrypted session cookie on unified same-origin requests
  const nextAuthSessionCookie =
    rawCookies['__Secure-next-auth.session-token'] ||
    rawCookies['next-auth.session-token'];

  if (nextAuthSessionCookie) {
    try {
      const decodedSession = await decodeNextAuthJwt({
        token: nextAuthSessionCookie,
        secret: nextAuthSecret,
      });

      if (decodedSession && decodedSession.session_id && (decodedSession.id || decodedSession.email)) {
        let admin = null;
        if (decodedSession.id) {
          admin = await AdminUser.findByPk(decodedSession.id, {
            attributes: ['id', 'full_name', 'email', 'role', 'preferred_lang', 'is_active', 'session_id', 'active_sessions'],
          });
        }
        if (!admin && decodedSession.email) {
          admin = await AdminUser.findOne({
            where: { email: String(decodedSession.email).toLowerCase().trim() },
            attributes: ['id', 'full_name', 'email', 'role', 'preferred_lang', 'is_active', 'session_id', 'active_sessions'],
          });
        }

        if (isSessionValid(admin, decodedSession.session_id)) {
          req.user = admin;
          req.currentSessionId = String(decodedSession.session_id);
          return next();
        }
        lastJwtError = lastJwtError || new Error('Session expired or invalidated');
      }
    } catch (sessionErr) {
      lastJwtError = lastJwtError || sessionErr;
    }
  }

  if (candidateTokens.length === 0 && !nextAuthSessionCookie) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token is missing. Please log in.',
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid or expired session token.',
    error: lastJwtError ? lastJwtError.message : 'Session expired',
  });
};

module.exports = authMiddleware;
