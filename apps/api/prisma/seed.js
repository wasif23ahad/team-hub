const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ─── Demo Users ────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('Demo1234!', 10);

  const demo = await prisma.user.upsert({
    where: { email: 'demo@teamhub.dev' },
    update: {},
    create: {
      email: 'demo@teamhub.dev',
      password: passwordHash,
      name: 'Demo Admin',
      avatarUrl: null,
    },
  });

  const alice = await prisma.user.upsert({
    where: { email: 'alice@teamhub.dev' },
    update: {},
    create: {
      email: 'alice@teamhub.dev',
      password: passwordHash,
      name: 'Alice Chen',
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: 'bob@teamhub.dev' },
    update: {},
    create: {
      email: 'bob@teamhub.dev',
      password: passwordHash,
      name: 'Bob Smith',
    },
  });

  // ─── Workspace ──────────────────────────────────────────────────────
  const workspace = await prisma.workspace.upsert({
    where: { id: 'seed-workspace-1' },
    update: {},
    create: {
      id: 'seed-workspace-1',
      name: 'Product Team',
      description: 'Main workspace for the product development team',
      accentColor: '#6366f1',
    },
  });

  // ─── Members ────────────────────────────────────────────────────────
  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: demo.id } },
    update: {},
    create: { workspaceId: workspace.id, userId: demo.id, role: 'ADMIN' },
  });

  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: alice.id } },
    update: {},
    create: { workspaceId: workspace.id, userId: alice.id, role: 'MEMBER' },
  });

  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: bob.id } },
    update: {},
    create: { workspaceId: workspace.id, userId: bob.id, role: 'MEMBER' },
  });

  // ─── Goals ──────────────────────────────────────────────────────────
  const goal1 = await prisma.goal.upsert({
    where: { id: 'seed-goal-1' },
    update: {},
    create: {
      id: 'seed-goal-1',
      workspaceId: workspace.id,
      ownerId: demo.id,
      title: 'Launch v2.0 of the platform',
      description: 'Complete redesign and new feature rollout',
      status: 'IN_PROGRESS',
      progress: 60,
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const goal2 = await prisma.goal.upsert({
    where: { id: 'seed-goal-2' },
    update: {},
    create: {
      id: 'seed-goal-2',
      workspaceId: workspace.id,
      ownerId: alice.id,
      title: 'Improve test coverage to 80%',
      description: 'Add unit and integration tests across all modules',
      status: 'NOT_STARTED',
      progress: 0,
      dueDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    },
  });

  // ─── Milestones ─────────────────────────────────────────────────────
  await prisma.milestone.createMany({
    skipDuplicates: true,
    data: [
      { id: 'seed-ms-1', goalId: goal1.id, title: 'Design system finalized', progress: 100 },
      { id: 'seed-ms-2', goalId: goal1.id, title: 'API endpoints complete',  progress: 80 },
      { id: 'seed-ms-3', goalId: goal1.id, title: 'Frontend pages built',    progress: 40 },
      { id: 'seed-ms-4', goalId: goal1.id, title: 'QA & Bug fixes',          progress: 0 },
    ],
  });

  // ─── Goal Updates ────────────────────────────────────────────────────
  await prisma.goalUpdate.createMany({
    skipDuplicates: true,
    data: [
      {
        id: 'seed-gu-1',
        goalId: goal1.id,
        authorId: demo.id,
        content: 'Design system is fully done. Moving to API integration.',
      },
      {
        id: 'seed-gu-2',
        goalId: goal1.id,
        authorId: alice.id,
        content: 'Auth and workspace endpoints are live and tested.',
      },
    ],
  });

  // ─── Announcements ──────────────────────────────────────────────────
  const ann1 = await prisma.announcement.upsert({
    where: { id: 'seed-ann-1' },
    update: {},
    create: {
      id: 'seed-ann-1',
      workspaceId: workspace.id,
      authorId: demo.id,
      title: '🚀 Welcome to Team Hub!',
      content: JSON.stringify({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Welcome to our collaborative workspace. Use goals to track progress, announcements to broadcast updates, and action items to manage tasks.' }],
          },
        ],
      }),
      isPinned: true,
    },
  });

  await prisma.announcement.upsert({
    where: { id: 'seed-ann-2' },
    update: {},
    create: {
      id: 'seed-ann-2',
      workspaceId: workspace.id,
      authorId: demo.id,
      title: 'Sprint 3 kick-off',
      content: JSON.stringify({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Sprint 3 starts Monday. Focus areas: API integration and frontend polish. Please update your action items by EOD Friday.' }],
          },
        ],
      }),
      isPinned: false,
    },
  });

  // ─── Reactions ───────────────────────────────────────────────────────
  await prisma.reaction.createMany({
    skipDuplicates: true,
    data: [
      { id: 'seed-r-1', announcementId: ann1.id, userId: alice.id, emoji: '🎉' },
      { id: 'seed-r-2', announcementId: ann1.id, userId: bob.id,   emoji: '🎉' },
      { id: 'seed-r-3', announcementId: ann1.id, userId: bob.id,   emoji: '👍' },
    ],
  });

  // ─── Action Items ────────────────────────────────────────────────────
  await prisma.actionItem.createMany({
    skipDuplicates: true,
    data: [
      {
        id: 'seed-ai-1',
        workspaceId: workspace.id,
        goalId: goal1.id,
        assigneeId: alice.id,
        title: 'Implement JWT refresh token rotation',
        priority: 'HIGH',
        status: 'DONE',
        dueDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
      {
        id: 'seed-ai-2',
        workspaceId: workspace.id,
        goalId: goal1.id,
        assigneeId: bob.id,
        title: 'Build Kanban board component',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
      {
        id: 'seed-ai-3',
        workspaceId: workspace.id,
        goalId: goal1.id,
        assigneeId: demo.id,
        title: 'Write OpenAPI docs for auth routes',
        priority: 'MEDIUM',
        status: 'TODO',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      {
        id: 'seed-ai-4',
        workspaceId: workspace.id,
        goalId: null,
        assigneeId: alice.id,
        title: 'Set up Railway deployment pipeline',
        priority: 'CRITICAL',
        status: 'IN_REVIEW',
        dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  console.log('✅ Seed complete!');
  console.log('   Demo login: demo@teamhub.dev / Demo1234!');
  console.log('   Also seeded: alice@teamhub.dev, bob@teamhub.dev (same password)');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
