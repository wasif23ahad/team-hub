const jwt = require('jsonwebtoken');

const ACCESS_EXPIRY  = '15m';
const REFRESH_EXPIRY = '7d';
const REFRESH_MS     = 7 * 24 * 60 * 60 * 1000;

function signAccess(payload) {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_EXPIRY });
}

function signRefresh(payload) {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
}

function verifyAccess(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

function verifyRefresh(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

/** Set both tokens as httpOnly cookies on the response */
function setTokenCookies(res, { accessToken, refreshToken }) {
  const isProd = process.env.NODE_ENV === 'production';

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 15 * 60 * 1000,          // 15 min
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: REFRESH_MS,               // 7 days
    path: '/api/v1/auth/refresh',     // restrict to refresh endpoint
  });
}

/** Clear both token cookies */
function clearTokenCookies(res) {
  const isProd = process.env.NODE_ENV === 'production';
  const opts = { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' };
  res.clearCookie('accessToken', opts);
  res.clearCookie('refreshToken', { ...opts, path: '/api/v1/auth/refresh' });
}

module.exports = {
  signAccess,
  signRefresh,
  verifyAccess,
  verifyRefresh,
  setTokenCookies,
  clearTokenCookies,
  REFRESH_MS,
};
