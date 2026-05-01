const express = require('express');
const prisma  = require('../lib/prisma');
const auth    = require('../middleware/auth');

const router = express.Router();

// ─── GET /notifications ───────────────────────────────────────────────────────
router.get('/', auth, async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const [notifications, total] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    }),
    prisma.notification.count({ where: { userId: req.user.id } }),
  ]);

  const unreadCount = await prisma.notification.count({
    where: { userId: req.user.id, isRead: false },
  });

  return res.json({ notifications, total, unreadCount });
});

// ─── PATCH /notifications/:id/read ───────────────────────────────────────────
router.patch('/:id/read', auth, async (req, res) => {
  await prisma.notification.updateMany({
    where: { id: req.params.id, userId: req.user.id },
    data:  { isRead: true },
  });
  return res.json({ message: 'Marked as read' });
});

// ─── PATCH /notifications/read-all ───────────────────────────────────────────
router.patch('/read-all', auth, async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user.id, isRead: false },
    data:  { isRead: true },
  });
  return res.json({ message: 'All notifications marked as read' });
});

module.exports = router;
