import { create } from 'zustand';
import { api } from '@/lib/api';

export const useAuthStore = create((set, get) => ({
  user:      null,
  isLoading: true,

  // Called once on app mount
  fetchMe: async () => {
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data.user, isLoading: false });
    } catch {
      set({ user: null, isLoading: false });
    }
  },

  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    set({ user: data.user });
    return data.user;
  },

  register: async (email, password, name) => {
    const { data } = await api.post('/auth/register', { email, password, name });
    set({ user: data.user });
    return data.user;
  },

  logout: async () => {
    await api.post('/auth/logout');
    set({ user: null });
  },

  updateProfile: async (name) => {
    const { data } = await api.patch('/auth/profile', { name });
    set({ user: data.user });
  },

  uploadAvatar: async (file) => {
    const form = new FormData();
    form.append('avatar', file);
    const { data } = await api.post('/auth/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    set({ user: data.user });
  },
}));
