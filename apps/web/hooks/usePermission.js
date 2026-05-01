'use client';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { can } from '@team-hub/shared';

/**
 * RBAC hook — Advanced Feature #4 frontend enforcement
 * @param {string} permission - e.g. 'goal:create', 'announcement:pin'
 * @returns {boolean}
 *
 * Usage:
 *   const canPin = usePermission('announcement:pin');
 *   {canPin && <PinButton />}
 */
export function usePermission(permission) {
  const myRole = useWorkspaceStore(s => s.myRole);
  if (!myRole) return false;
  return can(myRole, permission);
}
