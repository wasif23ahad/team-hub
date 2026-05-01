import { create } from 'zustand';
import { api } from '@/lib/api';

export const useWorkspaceStore = create((set, get) => ({
  workspaces:       [],
  activeWorkspace:  null,
  members:          [],
  onlineUserIds:    new Set(),
  myRole:           null,
  isLoading:        false,

  fetchWorkspaces: async () => {
    set({ isLoading: true });
    const { data } = await api.get('/workspaces');
    set({ workspaces: data.workspaces, isLoading: false });
    return data.workspaces;
  },

  setActiveWorkspace: async (workspaceId) => {
    set({ isLoading: true });
    const { data } = await api.get(`/workspaces/${workspaceId}`);
    set({
      activeWorkspace: data.workspace,
      members:         data.workspace.members,
      myRole:          data.workspace.myRole,
      onlineUserIds:   new Set(),
      isLoading:       false,
    });
    // Persist active workspace in localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('activeWorkspaceId', workspaceId);
    }
    return data.workspace;
  },

  createWorkspace: async ({ name, description, accentColor }) => {
    const { data } = await api.post('/workspaces', { name, description, accentColor });
    set(s => ({ workspaces: [data.workspace, ...s.workspaces] }));
    return data.workspace;
  },

  updateWorkspace: async (workspaceId, updates) => {
    const { data } = await api.patch(`/workspaces/${workspaceId}`, updates);
    set(s => ({
      workspaces: s.workspaces.map(w => w.id === workspaceId ? { ...w, ...data.workspace } : w),
      activeWorkspace: s.activeWorkspace?.id === workspaceId
        ? { ...s.activeWorkspace, ...data.workspace }
        : s.activeWorkspace,
    }));
  },

  inviteMember: async (workspaceId, email, role = 'MEMBER') => {
    const { data } = await api.post(`/workspaces/${workspaceId}/invite`, { email, role });
    set(s => ({ members: [...s.members, data.member] }));
    return data.member;
  },

  removeMember: async (workspaceId, userId) => {
    await api.delete(`/workspaces/${workspaceId}/members/${userId}`);
    set(s => ({ members: s.members.filter(m => m.user.id !== userId) }));
  },

  changeMemberRole: async (workspaceId, userId, role) => {
    const { data } = await api.patch(`/workspaces/${workspaceId}/members/${userId}`, { role });
    set(s => ({
      members: s.members.map(m => m.user.id === userId ? { ...m, role: data.member.role } : m),
    }));
  },

  // Socket presence handlers
  setMemberOnline: (userId, isOnline) => {
    set(s => {
      const next = new Set(s.onlineUserIds);
      isOnline ? next.add(userId) : next.delete(userId);
      return { onlineUserIds: next };
    });
  },
}));
