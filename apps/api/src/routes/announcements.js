const express = require('express');
const prisma  = require('../lib/prisma');
const auth    = require('../middleware/auth');
const { rbac, isMember } = require('../middleware/rbac');

const router = express.Router({ mergeParams: true });

const ANN_INCLUDE = {
  author:    { select: { id: true, name: true, avatarUrl: true } },
  reactions: {
    include: { user: { select: { id: true, name: true } } },
  },
  comments: {
    include: { author: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: 'asc' },
  },
};

// ─── GET /workspaces/:workspaceId/announcements ───────────────────────────────
router.get('/', auth, isMember, async (req, res) => {
  const announcements = await prisma.announcement.findMany({
    where: { workspaceId: req.params.workspaceId },
    include: ANN_INCLUDE,
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
  });
  return res.json({ announcements });
});

// ─── POST /workspaces/:workspaceId/announcements ──────────────────────────────
router.post('/', auth, rbac('announcement:create'), async (req, res) => {
  const { title, content } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'title is required' });
  if (!content)       return res.status(400).json({ error: 'content is required' });

  // Enforce max 3 pinned if isPinned is requested
  const { isPinned = false } = req.body;
  if (isPinned) {
    const pinnedCount = await prisma.announcement.count({
      where: { workspaceId: req.params.workspaceId, isPinned: true },
    });
    if (pinnedCount >= 3) {
      return res.status(400).json({ error: 'Max 3 pinned announcements allowed' });
    }
  }

  const announcement = await prisma.announcement.create({
    data: {
      workspaceId: req.params.workspaceId,
      authorId:    req.user.id,
      title:       title.trim(),
      content:     typeof content === 'object' ? JSON.stringify(content) : content,
      isPinned,
    },
    include: ANN_INCLUDE,
  });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('announcement:new', { announcement });

  return res.status(201).json({ announcement });
});

// ─── PATCH /workspaces/:workspaceId/announcements/:id ────────────────────────
router.patch('/:id', auth, rbac('announcement:update'), async (req, res) => {
  const { title, content } = req.body;

  const announcement = await prisma.announcement.update({
    where: { id: req.params.id },
    data: {
      ...(title   !== undefined && { title: title.trim() }),
      ...(content !== undefined && {
        content: typeof content === 'object' ? JSON.stringify(content) : content,
      }),
    },
    include: ANN_INCLUDE,
  });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('announcement:updated', { announcement });

  return res.json({ announcement });
});

// ─── DELETE /workspaces/:workspaceId/announcements/:id ───────────────────────
router.delete('/:id', auth, rbac('announcement:delete'), async (req, res) => {
  await prisma.announcement.delete({ where: { id: req.params.id } });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('announcement:deleted', { id: req.params.id });

  return res.json({ message: 'Announcement deleted' });
});

// ─── PATCH /workspaces/:workspaceId/announcements/:id/pin ─────────────────────
router.patch('/:id/pin', auth, rbac('announcement:pin'), async (req, res) => {
  const current = await prisma.announcement.findUnique({ where: { id: req.params.id } });
  if (!current) return res.status(404).json({ error: 'Announcement not found' });

  if (!current.isPinned) {
    const pinnedCount = await prisma.announcement.count({
      where: { workspaceId: req.params.workspaceId, isPinned: true },
    });
    if (pinnedCount >= 3) {
      return res.status(400).json({ error: 'Max 3 pinned announcements' });
    }
  }

  const announcement = await prisma.announcement.update({
    where: { id: req.params.id },
    data:  { isPinned: !current.isPinned },
    include: ANN_INCLUDE,
  });

  return res.json({ announcement });
});

// ─── POST /workspaces/:workspaceId/announcements/:id/react ───────────────────
router.post('/:id/react', auth, rbac('announcement:react'), async (req, res) => {
  const { emoji } = req.body;
  if (!emoji) return res.status(400).json({ error: 'emoji is required' });

  const existing = await prisma.reaction.findUnique({
    where: {
      userId_announcementId_emoji: {
        userId:         req.user.id,
        announcementId: req.params.id,
        emoji,
      },
    },
  });

  let action;
  if (existing) {
    await prisma.reaction.delete({ where: { id: existing.id } });
    action = 'removed';
  } else {
    await prisma.reaction.create({
      data: { userId: req.user.id, announcementId: req.params.id, emoji },
    });
    action = 'added';
  }

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('reaction:toggle', {
    announcementId: req.params.id,
    emoji,
    userId: req.user.id,
    action,
  });

  return res.json({ action, emoji });
});

// ─── POST /workspaces/:workspaceId/announcements/:id/comments ────────────────
router.post('/:id/comments', auth, rbac('announcement:comment'), async (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'content is required' });

  // Parse @mentions — notify mentioned users
  const mentionPattern = /@\[([^\]]+)\]\(([^)]+)\)/g;
  const mentions = [];
  let match;
  while ((match = mentionPattern.exec(content)) !== null) {
    mentions.push({ name: match[1], id: match[2] });
  }

  const comment = await prisma.comment.create({
    data: {
      announcementId: req.params.id,
      authorId:       req.user.id,
      content:        content.trim(),
    },
    include: { author: { select: { id: true, name: true, avatarUrl: true } } },
  });

  // Create notifications for mentioned users
  const io = req.app.get('io');
  for (const mention of mentions) {
    if (mention.id !== req.user.id) {
      const notification = await prisma.notification.create({
        data: {
          userId:  mention.id,
          type:    'MENTION',
          payload: {
            mentionedBy:    req.user.name,
            announcementId: req.params.id,
            commentId:      comment.id,
            workspaceId:    req.params.workspaceId,
          },
        },
      });
      // Push to the mentioned user's personal room
      io?.to(`user:${mention.id}`).emit('notification:new', { notification });
    }
  }

  io?.to(`workspace:${req.params.workspaceId}`).emit('comment:new', {
    announcementId: req.params.id,
    comment,
  });

  return res.status(201).json({ comment });
});

// ─── DELETE /workspaces/:workspaceId/announcements/:id/comments/:cid ─────────
router.delete('/:id/comments/:cid', auth, isMember, async (req, res) => {
  const comment = await prisma.comment.findUnique({ where: { id: req.params.cid } });
  if (!comment) return res.status(404).json({ error: 'Comment not found' });

  const isOwner = comment.authorId === req.user.id;
  const isAdmin = req.workspaceMember.role === 'ADMIN';
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: 'Not allowed' });
  }

  await prisma.comment.delete({ where: { id: req.params.cid } });
  return res.json({ message: 'Comment deleted' });
});

module.exports = router;
