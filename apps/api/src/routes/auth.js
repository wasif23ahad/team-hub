const express = require('express');
const bcrypt  = require('bcryptjs');
const prisma  = require('../lib/prisma');
const { signAccess, signRefresh, verifyRefresh, setTokenCookies, clearTokenCookies, REFRESH_MS } = require('../lib/jwt');
const authMiddleware  = require('../middleware/auth');
const { uploadAvatar } = require('../lib/cloudinary');

const router = express.Router();

// ─── POST /auth/register ─────────────────────────────────────────────────────
/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, name]
 *             properties:
 *               email:    { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               name:     { type: string }
 *     responses:
 *       201: { description: User created, sets auth cookies }
 *       409: { description: Email already registered }
 */
router.post('/register', async (req, res) => {
  const { email, password, name } = req.body;

  if (!email || !password || !name) {
    return res.status(400).json({ error: 'email, password, and name are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, password: hash, name },
    select: { id: true, email: true, name: true, avatarUrl: true, createdAt: true },
  });

  const accessToken  = signAccess({ userId: user.id });
  const refreshToken = signRefresh({ userId: user.id });

  await prisma.refreshToken.create({
    data: {
      token:     refreshToken,
      userId:    user.id,
      expiresAt: new Date(Date.now() + REFRESH_MS),
    },
  });

  setTokenCookies(res, { accessToken, refreshToken });
  return res.status(201).json({ user });
});

// ─── POST /auth/login ─────────────────────────────────────────────────────────
/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login and receive auth cookies
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:    { type: string }
 *               password: { type: string }
 *     responses:
 *       200: { description: Login successful }
 *       401: { description: Invalid credentials }
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const accessToken  = signAccess({ userId: user.id });
  const refreshToken = signRefresh({ userId: user.id });

  await prisma.refreshToken.create({
    data: {
      token:     refreshToken,
      userId:    user.id,
      expiresAt: new Date(Date.now() + REFRESH_MS),
    },
  });

  setTokenCookies(res, { accessToken, refreshToken });
  return res.json({
    user: { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatarUrl },
  });
});

// ─── POST /auth/logout ────────────────────────────────────────────────────────
router.post('/logout', authMiddleware, async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken) {
    await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
  }
  clearTokenCookies(res);
  return res.json({ message: 'Logged out' });
});

// ─── POST /auth/refresh ───────────────────────────────────────────────────────
/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate access + refresh token pair
 *     responses:
 *       200: { description: Tokens rotated }
 *       401: { description: Invalid refresh token }
 */
router.post('/refresh', async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) return res.status(401).json({ error: 'No refresh token' });

  let payload;
  try {
    payload = verifyRefresh(token);
  } catch {
    return res.status(401).json({ error: 'Invalid refresh token' });
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token } });
  if (!stored || stored.expiresAt < new Date()) {
    return res.status(401).json({ error: 'Refresh token expired or revoked' });
  }

  // Rotate — delete old, issue new pair
  await prisma.refreshToken.delete({ where: { token } });

  const newAccess  = signAccess({ userId: payload.userId });
  const newRefresh = signRefresh({ userId: payload.userId });

  await prisma.refreshToken.create({
    data: {
      token:     newRefresh,
      userId:    payload.userId,
      expiresAt: new Date(Date.now() + REFRESH_MS),
    },
  });

  setTokenCookies(res, { accessToken: newAccess, refreshToken: newRefresh });
  return res.json({ message: 'Tokens refreshed' });
});

// ─── GET /auth/me ─────────────────────────────────────────────────────────────
router.get('/me', authMiddleware, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, email: true, name: true, avatarUrl: true, createdAt: true },
  });
  return res.json({ user });
});

// ─── PATCH /auth/profile ──────────────────────────────────────────────────────
router.patch('/profile', authMiddleware, async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'name is required' });

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data:  { name: name.trim() },
    select: { id: true, email: true, name: true, avatarUrl: true },
  });
  return res.json({ user });
});

// ─── POST /auth/avatar ────────────────────────────────────────────────────────
router.post('/avatar', authMiddleware, uploadAvatar.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data:  { avatarUrl: req.file.path },
    select: { id: true, email: true, name: true, avatarUrl: true },
  });
  return res.json({ user });
});

module.exports = router;
