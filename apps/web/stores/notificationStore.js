import { create } from 'zustand';
import { api } from '@/lib/api';

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount:   0,
  isLoading:     false,

  fetchNotifications: async () => {
    set({ isLoading: true });
    const { data } = await api.get('/notifications');
    set({ notifications: data.notifications, unreadCount: data.unreadCount, isLoading: false });
  },

  markAsRead: async (id) => {
    set(s => ({
      notifications: s.notifications.map(n => n.id === id ? { ...n, isRead: true } : n),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }));
    await api.patch(`/notifications/${id}/read`);
  },

  markAllAsRead: async () => {
    set(s => ({
      notifications: s.notifications.map(n => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));
    await api.patch('/notifications/read-all');
  },

  // Socket handler — new notification pushed from server
  addNotification: (notification) => {
    set(s => ({
      notifications: [notification, ...s.notifications],
      unreadCount: s.unreadCount + 1,
    }));
  },
}));
