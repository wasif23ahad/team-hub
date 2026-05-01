const express = require('express');
const prisma  = require('../lib/prisma');
const auth    = require('../middleware/auth');
const { rbac, isMember } = require('../middleware/rbac');

const router = express.Router({ mergeParams: true }); // mergeParams for workspaceId

const GOAL_INCLUDE = {
  owner:      { select: { id: true, name: true, avatarUrl: true } },
  milestones: { orderBy: { createdAt: 'asc' } },
  updates: {
    include: { author: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  },
  _count: { select: { actionItems: true } },
};

// ─── GET /workspaces/:workspaceId/goals ───────────────────────────────────────
router.get('/', auth, isMember, async (req, res) => {
  const { status, ownerId } = req.query;

  const goals = await prisma.goal.findMany({
    where: {
      workspaceId: req.params.workspaceId,
      ...(status  && { status }),
      ...(ownerId && { ownerId }),
    },
    include: GOAL_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });

  return res.json({ goals });
});

// ─── POST /workspaces/:workspaceId/goals ──────────────────────────────────────
router.post('/', auth, rbac('goal:create'), async (req, res) => {
  const { title, description, dueDate } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'title is required' });

  const goal = await prisma.goal.create({
    data: {
      workspaceId: req.params.workspaceId,
      ownerId:     req.user.id,
      title:       title.trim(),
      description: description?.trim(),
      dueDate:     dueDate ? new Date(dueDate) : undefined,
    },
    include: GOAL_INCLUDE,
  });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('goal:updated', goal);

  return res.status(201).json({ goal });
});

// ─── GET /workspaces/:workspaceId/goals/:id ───────────────────────────────────
router.get('/:id', auth, isMember, async (req, res) => {
  const goal = await prisma.goal.findFirst({
    where: { id: req.params.id, workspaceId: req.params.workspaceId },
    include: {
      ...GOAL_INCLUDE,
      updates: {
        include: { author: { select: { id: true, name: true, avatarUrl: true } } },
        orderBy: { createdAt: 'desc' },
      },
      actionItems: {
        include: { assignee: { select: { id: true, name: true, avatarUrl: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!goal) return res.status(404).json({ error: 'Goal not found' });
  return res.json({ goal });
});

// ─── PATCH /workspaces/:workspaceId/goals/:id ─────────────────────────────────
router.patch('/:id', auth, isMember, async (req, res) => {
  const goal = await prisma.goal.findFirst({
    where: { id: req.params.id, workspaceId: req.params.workspaceId },
  });
  if (!goal) return res.status(404).json({ error: 'Goal not found' });

  // RBAC: only owner or admin can update
  const isOwner = goal.ownerId === req.user.id;
  const isAdmin = req.workspaceMember.role === 'ADMIN';
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: 'Only the goal owner or an admin can update this goal' });
  }

  const { title, description, status, dueDate } = req.body;

  const updated = await prisma.goal.update({
    where: { id: req.params.id },
    data: {
      ...(title       !== undefined && { title: title.trim() }),
      ...(description !== undefined && { description }),
      ...(status      !== undefined && { status }),
      ...(dueDate     !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
    },
    include: GOAL_INCLUDE,
  });

  const io = req.app.get('io');
  io?.to(`workspace:${req.params.workspaceId}`).emit('goal:updated', updated);

  return res.json({ goal: updated });
});

// ─── DELETE /workspaces/:workspaceId/goals/:id ────────────────────────────────
router.delete('/:id', auth, isMember, async (req, res) => {
  const goal = await prisma.goal.findFirst({
    where: { id: req.params.id, workspaceId: req.params.workspaceId },
  });
  if (!goal) return res.status(404).json({ error: 'Goal not found' });

  const isOwner = goal.ownerId === req.user.id;
  const isAdmin = req.workspaceMember.role === 'ADMIN';
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: 'Only the goal owner or an admin can delete this goal' });
  }

  await prisma.goal.delete({ where: { id: req.params.id } });
  return res.json({ message: 'Goal deleted' });
});

// ─── POST /workspaces/:workspaceId/goals/:id/updates ──────────────────────────
router.post('/:id/updates', auth, rbac('goal:update:post'), async (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'content is required' });

  const goal = await prisma.goal.findFirst({
    where: { id: req.params.id, workspaceId: req.params.workspaceId },
  });
  if (!goal) return res.status(404).json({ error: 'Goal not found' });

  const update = await prisma.goalUpdate.create({
    data: { goalId: req.params.id, authorId: req.user.id, content: content.trim() },
    include: { author: { select: { id: true, name: true, avatarUrl: true } } },
  });

  return res.status(201).json({ update });
});

// ─── POST /workspaces/:workspaceId/goals/:id/milestones ───────────────────────
router.post('/:id/milestones', auth, rbac('milestone:create'), async (req, res) => {
  const { title, progress = 0 } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'title is required' });

  const milestone = await prisma.milestone.create({
    data: { goalId: req.params.id, title: title.trim(), progress: Number(progress) },
  });

  // Recompute goal progress from milestones
  await recomputeGoalProgress(req.params.id);

  return res.status(201).json({ milestone });
});

// ─── PATCH /workspaces/:workspaceId/goals/:id/milestones/:mid ─────────────────
router.patch('/:id/milestones/:mid', auth, rbac('milestone:update'), async (req, res) => {
  const { title, progress } = req.body;

  const milestone = await prisma.milestone.update({
    where: { id: req.params.mid },
    data: {
      ...(title    !== undefined && { title: title.trim() }),
      ...(progress !== undefined && { progress: Math.min(100, Math.max(0, Number(progress))) }),
    },
  });

  await recomputeGoalProgress(req.params.id);

  const io = req.app.get('io');
  const updatedGoal = await prisma.goal.findUnique({
    where: { id: req.params.id },
    select: { id: true, progress: true, status: true },
  });
  io?.to(`workspace:${req.params.workspaceId}`).emit('goal:updated', updatedGoal);

  return res.json({ milestone });
});

// ─── DELETE /workspaces/:workspaceId/goals/:id/milestones/:mid ────────────────
router.delete('/:id/milestones/:mid', auth, rbac('milestone:delete'), async (req, res) => {
  await prisma.milestone.delete({ where: { id: req.params.mid } });
  await recomputeGoalProgress(req.params.id);
  return res.json({ message: 'Milestone deleted' });
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function recomputeGoalProgress(goalId) {
  const milestones = await prisma.milestone.findMany({ where: { goalId } });
  if (!milestones.length) return;

  const avg = Math.round(
    milestones.reduce((sum, m) => sum + m.progress, 0) / milestones.length
  );

  await prisma.goal.update({ where: { id: goalId }, data: { progress: avg } });
}

module.exports = router;
