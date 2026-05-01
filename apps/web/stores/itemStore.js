import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { api } from '@/lib/api';

export const useItemStore = create((set, get) => ({
  items:     [],
  view:      'kanban', // 'kanban' | 'list'
  isLoading: false,

  fetchItems: async (workspaceId, filters = {}) => {
    set({ isLoading: true });
    const params = new URLSearchParams(filters).toString();
    const { data } = await api.get(`/workspaces/${workspaceId}/items${params ? `?${params}` : ''}`);
    set({ items: data.items, isLoading: false });
  },

  setView: (view) => set({ view }),

  // ─── OPTIMISTIC CREATE ──────────────────────────────────────────────────────
  createItem: async (workspaceId, itemData, currentUser) => {
    const tempId = `temp_${nanoid(6)}`;
    const optimistic = {
      id:          tempId,
      workspaceId,
      title:       itemData.title,
      description: itemData.description || null,
      status:      'TODO',
      priority:    itemData.priority || 'MEDIUM',
      dueDate:     itemData.dueDate || null,
      assignee:    null,
      goal:        null,
      createdAt:   new Date().toISOString(),
      _pending:    true,
    };

    set(s => ({ items: [optimistic, ...s.items] }));

    try {
      const { data } = await api.post(`/workspaces/${workspaceId}/items`, itemData);
      set(s => ({ items: s.items.map(i => i.id === tempId ? data.item : i) }));
      return data.item;
    } catch (err) {
      set(s => ({ items: s.items.filter(i => i.id !== tempId) }));
      throw err;
    }
  },

  // ─── OPTIMISTIC STATUS UPDATE (for Kanban drag) ─────────────────────────────
  updateItemStatus: async (workspaceId, itemId, status) => {
    const prev = get().items.find(i => i.id === itemId);

    set(s => ({
      items: s.items.map(i => i.id === itemId ? { ...i, status } : i),
    }));

    try {
      await api.patch(`/workspaces/${workspaceId}/items/${itemId}`, { status });
    } catch (err) {
      set(s => ({ items: s.items.map(i => i.id === itemId ? prev : i) }));
      throw err;
    }
  },

  // ─── OPTIMISTIC UPDATE ──────────────────────────────────────────────────────
  updateItem: async (workspaceId, itemId, updates) => {
    const prev = get().items.find(i => i.id === itemId);

    set(s => ({
      items: s.items.map(i => i.id === itemId ? { ...i, ...updates } : i),
    }));

    try {
      const { data } = await api.patch(`/workspaces/${workspaceId}/items/${itemId}`, updates);
      set(s => ({ items: s.items.map(i => i.id === itemId ? data.item : i) }));
    } catch (err) {
      set(s => ({ items: s.items.map(i => i.id === itemId ? prev : i) }));
      throw err;
    }
  },

  // ─── OPTIMISTIC DELETE ──────────────────────────────────────────────────────
  deleteItem: async (workspaceId, itemId) => {
    const prev = get().items;
    set(s => ({ items: s.items.filter(i => i.id !== itemId) }));
    try {
      await api.delete(`/workspaces/${workspaceId}/items/${itemId}`);
    } catch (err) {
      set({ items: prev });
      throw err;
    }
  },

  // Socket handler
  handleSocketUpdate: (item) => {
    set(s => ({
      items: s.items.map(i => i.id === item.id ? { ...i, ...item } : i),
    }));
  },

  // Computed: items grouped by status for Kanban
  getKanbanColumns: () => {
    const items = get().items;
    return {
      TODO:        items.filter(i => i.status === 'TODO'),
      IN_PROGRESS: items.filter(i => i.status === 'IN_PROGRESS'),
      IN_REVIEW:   items.filter(i => i.status === 'IN_REVIEW'),
      DONE:        items.filter(i => i.status === 'DONE'),
    };
  },
}));
