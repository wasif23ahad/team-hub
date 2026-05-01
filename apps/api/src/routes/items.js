const express = require('express');
const prisma  = require('../lib/prisma');
const auth    = require('../middleware/auth');
const { rbac, isMember } = require('../middleware/rbac');

const router = express.Router({ mergeParams: true });

const ITEM_INCLUDE = {
  assignee: { select: { id: true, name: true, avatarUrl: true } },
  goal:     { select: { id: true, title: true } },
};

// ─── GET /workspaces/:workspaceId/items ───────────────────────────────────────
router.get('/', auth, isMember, async (req, res) => {
  const { status, assigneeId, priority, goalId } = req.query;

  const items = await prisma.actionItem.findMany({
    where: {
      workspaceId: req.params.workspaceId,
      ...(status     && { status }),
      ...(assigneeId && { assigneeId }),
      ...(priority   && { priority }),
      ...(goalId     && { goalId }),
    },
    include: ITEM_INCLUDE,
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
  });

  return res.json({ items });
});

// ─── POST /workspaces/:workspaceId/items ──────────────────────────────────────
router.post('/', auth, rbac('item:create'), async (req, res) => {
  const { title, description, assigneeId, priority, dueDate, goalId } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'title is required' });

  const item = await prisma.actionItem.create({
    data: {
      workspaceId: req.params.workspaceId,
      title:       title.trim(),
      description: description?.trim(),
      assigneeId:  assigneeId || null,
      priority:    priority   || 'MEDIUM',
      dueDate:     dueDate ? new Date(dueDate) : undefined,
      goalId:      goalId    || null,
    },
    include: ITEM_INCLUDE,
  });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('item:updated', item);

  return res.status(201).json({ item });
});

// ─── PATCH /workspaces/:workspaceId/items/:id ─────────────────────────────────
router.patch('/:id', auth, isMember, async (req, res) => {
  const item = await prisma.actionItem.findFirst({
    where: { id: req.params.id, workspaceId: req.params.workspaceId },
  });
  if (!item) return res.status(404).json({ error: 'Item not found' });

  // RBAC: only assignee or admin can update
  const isAssignee = item.assigneeId === req.user.id;
  const isAdmin    = req.workspaceMember.role === 'ADMIN';
  const isCreator  = item.assigneeId === null; // unassigned items — anyone can update
  if (!isAssignee && !isAdmin && !isCreator) {
    return res.status(403).json({ error: 'Only the assignee or an admin can update this item' });
  }

  const { title, description, assigneeId, priority, status, dueDate, goalId } = req.body;

  const updated = await prisma.actionItem.update({
    where: { id: req.params.id },
    data: {
      ...(title       !== undefined && { title: title.trim() }),
      ...(description !== undefined && { description }),
      ...(assigneeId  !== undefined && { assigneeId: assigneeId || null }),
      ...(priority    !== undefined && { priority }),
      ...(status      !== undefined && { status }),
      ...(dueDate     !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
      ...(goalId      !== undefined && { goalId: goalId || null }),
    },
    include: ITEM_INCLUDE,
  });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('item:updated', updated);

  return res.json({ item: updated });
});

// ─── DELETE /workspaces/:workspaceId/items/:id ────────────────────────────────
router.delete('/:id', auth, isMember, async (req, res) => {
  const item = await prisma.actionItem.findFirst({
    where: { id: req.params.id, workspaceId: req.params.workspaceId },
  });
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const isAdmin = req.workspaceMember.role === 'ADMIN';
  if (!isAdmin) {
    return res.status(403).json({ error: 'Only admins can delete action items' });
  }

  await prisma.actionItem.delete({ where: { id: req.params.id } });
  return res.json({ message: 'Item deleted' });
});

module.exports = router;
