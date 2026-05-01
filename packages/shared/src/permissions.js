/**
 * RBAC Permission Matrix
 * Advanced Feature #4 — Controls all access across API and frontend
 * Usage (API):  rbacMiddleware('goal:create')
 * Usage (FE):   usePermission('goal:create')
 */

const PERMISSIONS = {
  // ─── Goals ─────────────────────────────────────────────────────────
  'goal:create':         ['ADMIN', 'MEMBER'],
  'goal:read':           ['ADMIN', 'MEMBER'],
  'goal:update:own':     ['ADMIN', 'MEMBER'],   // only owner can update
  'goal:update:any':     ['ADMIN'],
  'goal:delete:own':     ['ADMIN', 'MEMBER'],
  'goal:delete:any':     ['ADMIN'],
  'goal:update:post':    ['ADMIN', 'MEMBER'],   // post progress updates

  // ─── Milestones ────────────────────────────────────────────────────
  'milestone:create':    ['ADMIN', 'MEMBER'],
  'milestone:update':    ['ADMIN', 'MEMBER'],
  'milestone:delete':    ['ADMIN'],

  // ─── Announcements ─────────────────────────────────────────────────
  'announcement:create': ['ADMIN'],
  'announcement:update': ['ADMIN'],
  'announcement:delete': ['ADMIN'],
  'announcement:pin':    ['ADMIN'],
  'announcement:react':  ['ADMIN', 'MEMBER'],
  'announcement:comment':['ADMIN', 'MEMBER'],
  'comment:delete:own':  ['ADMIN', 'MEMBER'],
  'comment:delete:any':  ['ADMIN'],

  // ─── Action Items ───────────────────────────────────────────────────
  'item:create':         ['ADMIN', 'MEMBER'],
  'item:read':           ['ADMIN', 'MEMBER'],
  'item:update:own':     ['ADMIN', 'MEMBER'],
  'item:update:any':     ['ADMIN'],
  'item:delete:own':     ['ADMIN', 'MEMBER'],
  'item:delete:any':     ['ADMIN'],

  // ─── Workspace ─────────────────────────────────────────────────────
  'workspace:update':    ['ADMIN'],
  'workspace:delete':    ['ADMIN'],
  'member:invite':       ['ADMIN'],
  'member:remove':       ['ADMIN'],
  'member:role:change':  ['ADMIN'],

  // ─── Analytics ─────────────────────────────────────────────────────
  'analytics:read':      ['ADMIN', 'MEMBER'],
  'analytics:export':    ['ADMIN', 'MEMBER'],
};

/**
 * Check if a role has a given permission
 * @param {string} role - 'ADMIN' | 'MEMBER'
 * @param {string} permission - e.g. 'goal:create'
 * @returns {boolean}
 */
function can(role, permission) {
  return PERMISSIONS[permission]?.includes(role) ?? false;
}

module.exports = { PERMISSIONS, can };
