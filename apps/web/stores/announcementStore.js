import { create } from 'zustand';
import { api } from '@/lib/api';

export const useAnnouncementStore = create((set, get) => ({
  announcements: [],
  isLoading:     false,

  fetchAnnouncements: async (workspaceId) => {
    set({ isLoading: true });
    const { data } = await api.get(`/workspaces/${workspaceId}/announcements`);
    set({ announcements: data.announcements, isLoading: false });
  },

  createAnnouncement: async (workspaceId, annData, currentUser) => {
    const { data } = await api.post(`/workspaces/${workspaceId}/announcements`, annData);
    set(s => ({
      announcements: data.announcement.isPinned
        ? [data.announcement, ...s.announcements]
        : [data.announcement, ...s.announcements.filter(a => !a.isPinned), ...s.announcements.filter(a => a.isPinned)],
    }));
    return data.announcement;
  },

  deleteAnnouncement: async (workspaceId, id) => {
    const prev = get().announcements;
    set(s => ({ announcements: s.announcements.filter(a => a.id !== id) }));
    try {
      await api.delete(`/workspaces/${workspaceId}/announcements/${id}`);
    } catch (err) {
      set({ announcements: prev });
      throw err;
    }
  },

  togglePin: async (workspaceId, id) => {
    const { data } = await api.patch(`/workspaces/${workspaceId}/announcements/${id}/pin`);
    set(s => {
      const updated = s.announcements.map(a => a.id === id ? data.announcement : a);
      return {
        announcements: updated.sort((a, b) => (b.isPinned - a.isPinned)),
      };
    });
  },

  // ─── OPTIMISTIC REACTION ────────────────────────────────────────────────────
  toggleReaction: async (workspaceId, announcementId, emoji, currentUserId) => {
    // Snapshot for rollback
    const prev = get().announcements;

    set(s => ({
      announcements: s.announcements.map(a => {
        if (a.id !== announcementId) return a;
        const hasReacted = a.reactions.some(r => r.userId === currentUserId && r.emoji === emoji);
        const reactions = hasReacted
          ? a.reactions.filter(r => !(r.userId === currentUserId && r.emoji === emoji))
          : [...a.reactions, { userId: currentUserId, emoji, user: { id: currentUserId } }];
        return { ...a, reactions };
      }),
    }));

    try {
      await api.post(`/workspaces/${workspaceId}/announcements/${announcementId}/react`, { emoji });
    } catch (err) {
      set({ announcements: prev });
      throw err;
    }
  },

  addComment: async (workspaceId, announcementId, content) => {
    const { data } = await api.post(
      `/workspaces/${workspaceId}/announcements/${announcementId}/comments`,
      { content }
    );
    set(s => ({
      announcements: s.announcements.map(a =>
        a.id === announcementId
          ? { ...a, comments: [...(a.comments || []), data.comment] }
          : a
      ),
    }));
    return data.comment;
  },

  // Socket handlers
  handleSocketNew: (announcement) => {
    set(s => ({
      announcements: [announcement, ...s.announcements],
    }));
  },

  handleSocketUpdated: (announcement) => {
    set(s => ({
      announcements: s.announcements.map(a => a.id === announcement.id ? announcement : a),
    }));
  },

  handleSocketReaction: ({ announcementId, emoji, userId, action }) => {
    set(s => ({
      announcements: s.announcements.map(a => {
        if (a.id !== announcementId) return a;
        const reactions = action === 'added'
          ? [...a.reactions, { userId, emoji, user: { id: userId } }]
          : a.reactions.filter(r => !(r.userId === userId && r.emoji === emoji));
        return { ...a, reactions };
      }),
    }));
  },

  handleSocketComment: ({ announcementId, comment }) => {
    set(s => ({
      announcements: s.announcements.map(a =>
        a.id === announcementId
          ? { ...a, comments: [...(a.comments || []), comment] }
          : a
      ),
    }));
  },
}));
