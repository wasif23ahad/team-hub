import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { api } from '@/lib/api';

export const useGoalStore = create((set, get) => ({
  goals:     [],
  isLoading: false,

  fetchGoals: async (workspaceId, filters = {}) => {
    set({ isLoading: true });
    const params = new URLSearchParams(filters).toString();
    const { data } = await api.get(`/workspaces/${workspaceId}/goals${params ? `?${params}` : ''}`);
    set({ goals: data.goals, isLoading: false });
  },

  // ─── OPTIMISTIC CREATE ──────────────────────────────────────────────────────
  createGoal: async (workspaceId, goalData, currentUser) => {
    const tempId = `temp_${nanoid(6)}`;
    const optimistic = {
      id:          tempId,
      workspaceId,
      ownerId:     currentUser.id,
      owner:       { id: currentUser.id, name: currentUser.name, avatarUrl: currentUser.avatarUrl },
      title:       goalData.title,
      description: goalData.description || null,
      status:      'NOT_STARTED',
      progress:    0,
      dueDate:     goalData.dueDate || null,
      milestones:  [],
      updates:     [],
      _count:      { actionItems: 0 },
      createdAt:   new Date().toISOString(),
      _pending:    true,
    };

    // 1. Instant UI update
    set(s => ({ goals: [optimistic, ...s.goals] }));

    try {
      // 2. Real API call
      const { data } = await api.post(`/workspaces/${workspaceId}/goals`, goalData);
      // 3. Replace temp with real
      set(s => ({ goals: s.goals.map(g => g.id === tempId ? data.goal : g) }));
      return data.goal;
    } catch (err) {
      // 4. Rollback
      set(s => ({ goals: s.goals.filter(g => g.id !== tempId) }));
      throw err;
    }
  },

  // ─── OPTIMISTIC UPDATE ──────────────────────────────────────────────────────
  updateGoal: async (workspaceId, goalId, updates) => {
    const prev = get().goals.find(g => g.id === goalId);

    // 1. Instant update
    set(s => ({
      goals: s.goals.map(g => g.id === goalId ? { ...g, ...updates } : g),
    }));

    try {
      const { data } = await api.patch(`/workspaces/${workspaceId}/goals/${goalId}`, updates);
      set(s => ({ goals: s.goals.map(g => g.id === goalId ? data.goal : g) }));
    } catch (err) {
      // Rollback to previous state
      set(s => ({ goals: s.goals.map(g => g.id === goalId ? prev : g) }));
      throw err;
    }
  },

  // ─── OPTIMISTIC DELETE ──────────────────────────────────────────────────────
  deleteGoal: async (workspaceId, goalId) => {
    const prev = get().goals;

    // 1. Remove instantly
    set(s => ({ goals: s.goals.filter(g => g.id !== goalId) }));

    try {
      await api.delete(`/workspaces/${workspaceId}/goals/${goalId}`);
    } catch (err) {
      // Rollback
      set({ goals: prev });
      throw err;
    }
  },

  // ─── OPTIMISTIC MILESTONE UPDATE ───────────────────────────────────────────
  updateMilestone: async (workspaceId, goalId, milestoneId, updates) => {
    const prevGoals = get().goals;

    set(s => ({
      goals: s.goals.map(g => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.map(m =>
          m.id === milestoneId ? { ...m, ...updates } : m
        );
        // Recompute progress client-side
        const avg = milestones.length
          ? Math.round(milestones.reduce((sum, m) => sum + m.progress, 0) / milestones.length)
          : 0;
        return { ...g, milestones, progress: avg };
      }),
    }));

    try {
      await api.patch(`/workspaces/${workspaceId}/goals/${goalId}/milestones/${milestoneId}`, updates);
    } catch (err) {
      set({ goals: prevGoals });
      throw err;
    }
  },

  postUpdate: async (workspaceId, goalId, content) => {
    const { data } = await api.post(`/workspaces/${workspaceId}/goals/${goalId}/updates`, { content });
    set(s => ({
      goals: s.goals.map(g =>
        g.id === goalId ? { ...g, updates: [data.update, ...(g.updates || [])] } : g
      ),
    }));
    return data.update;
  },

  // Called by Socket.io when another user makes changes
  updateGoalFromSocket: (updatedGoal) => {
    set(s => ({
      goals: s.goals.map(g => g.id === updatedGoal.id ? { ...g, ...updatedGoal } : g),
    }));
  },
}));
