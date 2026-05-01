const express = require('express');
const prisma  = require('../lib/prisma');
const auth    = require('../middleware/auth');
const { isMember } = require('../middleware/rbac');

const router = express.Router({ mergeParams: true });

// ─── GET /workspaces/:workspaceId/analytics/stats ─────────────────────────────
router.get('/stats', auth, isMember, async (req, res) => {
  const wid = req.params.workspaceId;
  const now = new Date();
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const [totalGoals, completedThisWeek, overdueGoals, activeMembers, totalItems, completedItems] =
    await Promise.all([
      prisma.goal.count({ where: { workspaceId: wid } }),

      prisma.goal.count({
        where: { workspaceId: wid, status: 'DONE', updatedAt: { gte: weekAgo } },
      }),

      prisma.goal.count({
        where: { workspaceId: wid, dueDate: { lt: now }, status: { not: 'DONE' } },
      }),

      prisma.workspaceMember.count({ where: { workspaceId: wid } }),

      prisma.actionItem.count({ where: { workspaceId: wid } }),

      prisma.actionItem.count({ where: { workspaceId: wid, status: 'DONE' } }),
    ]);

  return res.json({
    stats: {
      totalGoals,
      completedThisWeek,
      overdueGoals,
      activeMembers,
      totalItems,
      completedItems,
      completionRate: totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0,
    },
  });
});

// ─── GET /workspaces/:workspaceId/analytics/chart ─────────────────────────────
// Returns goal completions per week for the last 8 weeks (for Recharts)
router.get('/chart', auth, isMember, async (req, res) => {
  const wid = req.params.workspaceId;
  const weeks = [];

  for (let i = 7; i >= 0; i--) {
    const end   = new Date();
    end.setDate(end.getDate() - i * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 7);

    const label = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const [goalsCompleted, itemsCompleted] = await Promise.all([
      prisma.goal.count({
        where: { workspaceId: wid, status: 'DONE', updatedAt: { gte: start, lt: end } },
      }),
      prisma.actionItem.count({
        where: { workspaceId: wid, status: 'DONE', updatedAt: { gte: start, lt: end } },
      }),
    ]);

    weeks.push({ week: label, goals: goalsCompleted, items: itemsCompleted });
  }

  return res.json({ chart: weeks });
});

// ─── GET /workspaces/:workspaceId/analytics/export ────────────────────────────
// CSV export of all goals + action items
router.get('/export', auth, isMember, async (req, res) => {
  const wid = req.params.workspaceId;

  const [goals, items] = await Promise.all([
    prisma.goal.findMany({
      where: { workspaceId: wid },
      include: { owner: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.actionItem.findMany({
      where: { workspaceId: wid },
      include: {
        assignee: { select: { name: true, email: true } },
        goal:     { select: { title: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const esc = v => (v == null ? '' : `"${String(v).replace(/"/g, '""')}"`);

  const goalsCsv = [
    ['ID', 'Title', 'Status', 'Owner', 'Owner Email', 'Progress %', 'Due Date', 'Created At'].join(','),
    ...goals.map(g =>
      [g.id, g.title, g.status, g.owner.name, g.owner.email, g.progress,
       g.dueDate?.toISOString().split('T')[0] || '', g.createdAt.toISOString().split('T')[0]]
        .map(esc).join(',')
    ),
  ].join('\n');

  const itemsCsv = [
    ['ID', 'Title', 'Status', 'Priority', 'Assignee', 'Assignee Email', 'Parent Goal', 'Due Date', 'Created At'].join(','),
    ...items.map(i =>
      [i.id, i.title, i.status, i.priority,
       i.assignee?.name || '', i.assignee?.email || '',
       i.goal?.title || '', i.dueDate?.toISOString().split('T')[0] || '',
       i.createdAt.toISOString().split('T')[0]]
        .map(esc).join(',')
    ),
  ].join('\n');

  const csv = `GOALS\n${goalsCsv}\n\nACTION ITEMS\n${itemsCsv}`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="workspace-export-${wid}.csv"`);
  return res.send(csv);
});

module.exports = router;
