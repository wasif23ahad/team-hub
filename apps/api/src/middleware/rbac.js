const prisma = require('../lib/prisma');
const { can } = require('@team-hub/shared');

/**
 * RBAC middleware factory — Advanced Feature #4
 * Reads workspace membership from DB, checks permission matrix
 *
 * Usage: router.post('/goals', auth, rbac('goal:create'), handler)
 *
 * Attaches req.workspaceMember = { role, workspaceId } for downstream use
 * workspaceId comes from req.params.workspaceId
 */
function rbac(permission) {
  return async (req, res, next) => {
    const workspaceId = req.params.workspaceId || req.body.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({ error: 'Workspace ID required' });
    }

    const member = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId: req.user.id },
      },
    });

    if (!member) {
      return res.status(403).json({ error: 'Not a member of this workspace' });
    }

    if (!can(member.role, permission)) {
      return res.status(403).json({
        error: `Permission denied: ${permission} requires role ${
          ['ADMIN', 'MEMBER'].filter(r => can(r, permission)).join(' or ')
        }`,
      });
    }

    req.workspaceMember = member;
    next();
  };
}

/**
 * Lightweight workspace membership check (no permission check)
 * Use for read operations where both Admin and Member can proceed
 */
function isMember(req, res, next) {
  return rbac('goal:read')(req, res, next);
}

module.exports = { rbac, isMember };
