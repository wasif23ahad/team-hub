const express = require('express');
const prisma  = require('../lib/prisma');
const auth    = require('../middleware/auth');
const { rbac, isMember } = require('../middleware/rbac');

const router = express.Router();

// ─── GET /workspaces — list user's workspaces ─────────────────────────────────
router.get('/', auth, async (req, res) => {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: req.user.id },
    include: {
      workspace: {
        include: {
          _count: { select: { members: true, goals: true } },
        },
      },
    },
    orderBy: { joinedAt: 'desc' },
  });

  const workspaces = memberships.map(m => ({
    ...m.workspace,
    role: m.role,
  }));

  return res.json({ workspaces });
});

// ─── POST /workspaces — create workspace ──────────────────────────────────────
router.post('/', auth, async (req, res) => {
  const { name, description, accentColor } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'name is required' });

  const workspace = await prisma.workspace.create({
    data: {
      name: name.trim(),
      description: description?.trim(),
      accentColor: accentColor || '#6366f1',
      members: {
        create: { userId: req.user.id, role: 'ADMIN' },
      },
    },
    include: { _count: { select: { members: true, goals: true } } },
  });

  return res.status(201).json({ workspace: { ...workspace, role: 'ADMIN' } });
});

// ─── GET /workspaces/:workspaceId — workspace detail + members ────────────────
router.get('/:workspaceId', auth, isMember, async (req, res) => {
  const workspace = await prisma.workspace.findUnique({
    where: { id: req.params.workspaceId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
        orderBy: { joinedAt: 'asc' },
      },
      _count: { select: { goals: true, announcements: true, actionItems: true } },
    },
  });

  if (!workspace) return res.status(404).json({ error: 'Workspace not found' });

  return res.json({
    workspace: {
      ...workspace,
      myRole: req.workspaceMember.role,
    },
  });
});

// ─── PATCH /workspaces/:workspaceId — update workspace ───────────────────────
router.patch('/:workspaceId', auth, rbac('workspace:update'), async (req, res) => {
  const { name, description, accentColor } = req.body;

  const workspace = await prisma.workspace.update({
    where: { id: req.params.workspaceId },
    data: {
      ...(name        && { name: name.trim() }),
      ...(description !== undefined && { description }),
      ...(accentColor && { accentColor }),
    },
  });

  return res.json({ workspace });
});

// ─── DELETE /workspaces/:workspaceId ─────────────────────────────────────────
router.delete('/:workspaceId', auth, rbac('workspace:delete'), async (req, res) => {
  await prisma.workspace.delete({ where: { id: req.params.workspaceId } });
  return res.json({ message: 'Workspace deleted' });
});

// ─── POST /workspaces/:workspaceId/invite ─────────────────────────────────────
router.post('/:workspaceId/invite', auth, rbac('member:invite'), async (req, res) => {
  const { email, role = 'MEMBER' } = req.body;
  if (!email) return res.status(400).json({ error: 'email is required' });

  const invitee = await prisma.user.findUnique({ where: { email } });
  if (!invitee) return res.status(404).json({ error: 'No user with that email' });

  const existing = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: req.params.workspaceId,
        userId: invitee.id,
      },
    },
  });
  if (existing) return res.status(409).json({ error: 'User is already a member' });

  const member = await prisma.workspaceMember.create({
    data: {
      workspaceId: req.params.workspaceId,
      userId: invitee.id,
      role: role === 'ADMIN' ? 'ADMIN' : 'MEMBER',
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });

  // Notify via socket (attached in app setup)
  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('member:joined', {
    member: { ...member.user, role: member.role },
  });

  return res.status(201).json({ member });
});

// ─── PATCH /workspaces/:workspaceId/members/:userId — change role ─────────────
router.patch('/:workspaceId/members/:userId', auth, rbac('member:role:change'), async (req, res) => {
  const { role } = req.body;
  if (!['ADMIN', 'MEMBER'].includes(role)) {
    return res.status(400).json({ error: 'role must be ADMIN or MEMBER' });
  }

  const member = await prisma.workspaceMember.update({
    where: {
      workspaceId_userId: {
        workspaceId: req.params.workspaceId,
        userId: req.params.userId,
      },
    },
    data: { role },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });

  return res.json({ member });
});

// ─── DELETE /workspaces/:workspaceId/members/:userId — remove member ──────────
router.delete('/:workspaceId/members/:userId', auth, rbac('member:remove'), async (req, res) => {
  if (req.params.userId === req.user.id) {
    return res.status(400).json({ error: 'Cannot remove yourself' });
  }

  await prisma.workspaceMember.delete({
    where: {
      workspaceId_userId: {
        workspaceId: req.params.workspaceId,
        userId: req.params.userId,
      },
    },
  });

  return res.json({ message: 'Member removed' });
});

module.exports = router;
