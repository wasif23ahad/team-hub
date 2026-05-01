'use client';
import { useState, useRef } from 'react';
import { useAuthStore } from '@/stores/authStore';

export default function ProfilePage() {
  const { user, updateProfile, uploadAvatar } = useAuthStore();
  const [name,    setName]    = useState(user?.name || '');
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [error,   setError]   = useState('');
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError('Name is required'); return; }
    setSaving(true); setError('');
    try {
      await updateProfile(name.trim());
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    try {
      await uploadAvatar(file);
    } catch {
      setError('Failed to upload avatar');
    }
  };

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Profile</h1>

      <div className="card p-6 space-y-6">
        {/* Avatar */}
        <div className="flex items-center gap-5">
          <div className="relative">
            {(preview || user?.avatarUrl) ? (
              <img src={preview || user?.avatarUrl} alt={user?.name}
                className="w-16 h-16 rounded-full object-cover ring-2 ring-indigo-200 dark:ring-indigo-800" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center
                              text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                {user?.name?.[0]?.toUpperCase() || '?'}
              </div>
            )}
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-6 h-6 bg-indigo-600 rounded-full flex items-center
                         justify-center text-white hover:bg-indigo-700 transition-colors shadow-sm"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{user?.name}</p>
            <p className="text-xs text-gray-500">{user?.email}</p>
            <p className="text-xs text-gray-400 mt-1">Click the pencil to change your avatar</p>
          </div>
        </div>

        {/* Edit form */}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 text-sm">{error}</div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Display name</label>
            <input value={name} onChange={e => setName(e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Email</label>
            <input value={user?.email || ''} disabled className="input opacity-60 cursor-not-allowed" />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            {saved && <span className="text-sm text-green-600 dark:text-green-400">✓ Saved!</span>}
          </div>
        </form>
      </div>
    </div>
  );
}
