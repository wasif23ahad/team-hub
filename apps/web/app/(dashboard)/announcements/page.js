'use client';
import { useEffect, useState } from 'react';
import { useWorkspaceStore }    from '@/stores/workspaceStore';
import { useAnnouncementStore } from '@/stores/announcementStore';
import { useAuthStore }         from '@/stores/authStore';
import { usePermission }        from '@/hooks/usePermission';
import { cn, timeAgo }          from '@/lib/utils';
import Modal from '@/components/ui/Modal';

const EMOJIS = ['👍', '🎉', '❤️', '🚀', '👀', '🙌'];

function ReactionBar({ announcement, workspaceId }) {
  const user          = useAuthStore(s => s.user);
  const toggleReaction = useAnnouncementStore(s => s.toggleReaction);

  // Group reactions by emoji
  const grouped = announcement.reactions.reduce((acc, r) => {
    acc[r.emoji] = acc[r.emoji] || { count: 0, users: [] };
    acc[r.emoji].count++;
    acc[r.emoji].users.push(r.userId);
    return acc;
  }, {});

  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {Object.entries(grouped).map(([emoji, { count, users }]) => (
        <button key={emoji}
          onClick={() => toggleReaction(workspaceId, announcement.id, emoji, user.id)}
          className={cn(
            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors',
            users.includes(user.id)
              ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
              : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300'
          )}>
          {emoji} <span>{count}</span>
        </button>
      ))}

      <div className="relative">
        <button onClick={() => setPickerOpen(o => !o)}
          className="inline-flex items-center px-2 py-0.5 rounded-full text-xs border border-dashed
                     border-gray-300 dark:border-gray-600 text-gray-400 hover:text-gray-600
                     hover:border-gray-400 transition-colors">
          +
        </button>
        {pickerOpen && (
          <div className="absolute bottom-full left-0 mb-1 flex gap-1 bg-white dark:bg-gray-900 rounded-xl
                          border border-gray-200 dark:border-gray-700 shadow-lg p-2 z-10">
            {EMOJIS.map(e => (
              <button key={e} onClick={() => { toggleReaction(workspaceId, announcement.id, e, user.id); setPickerOpen(false); }}
                className="text-lg hover:scale-125 transition-transform">
                {e}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CommentThread({ announcement, workspaceId }) {
  const { addComment } = useAnnouncementStore();
  const user  = useAuthStore(s => s.user);
  const [text, setText]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    try {
      await addComment(workspaceId, announcement.id, text);
      setText('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {announcement.comments?.map(c => (
        <div key={c.id} className="flex gap-2.5">
          <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center
                          text-xs font-medium text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5">
            {c.author?.name[0].toUpperCase()}
          </div>
          <div className="flex-1 bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2">
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-medium text-gray-900 dark:text-white">{c.author?.name}</span>
              <span className="text-xs text-gray-400">{timeAgo(c.createdAt)}</span>
            </div>
            <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{c.content}</p>
          </div>
        </div>
      ))}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center
                        text-xs font-medium text-indigo-700 dark:text-indigo-300 shrink-0 mt-1.5">
          {user?.name[0].toUpperCase()}
        </div>
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Add a comment…"
          className="input flex-1 text-xs py-1.5"
        />
        <button type="submit" disabled={loading || !text.trim()} className="btn-primary text-xs py-1.5 px-3">
          Post
        </button>
      </form>
    </div>
  );
}

function AnnouncementCard({ announcement, workspaceId }) {
  const canPin    = usePermission('announcement:pin');
  const canDelete = usePermission('announcement:delete');
  const { togglePin, deleteAnnouncement } = useAnnouncementStore();
  const [showComments, setShowComments]   = useState(false);

  // Parse Tiptap JSON content to text for display
  const renderContent = (content) => {
    try {
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;
      return parsed?.content?.map((node, i) => (
        <p key={i} className="text-sm text-gray-700 dark:text-gray-300 mb-1">
          {node?.content?.map(c => c.text).join('') || ''}
        </p>
      ));
    } catch {
      return <p className="text-sm text-gray-700 dark:text-gray-300">{content}</p>;
    }
  };

  return (
    <div className={cn('card p-5 transition-shadow hover:shadow-md',
      announcement.isPinned && 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-950/20'
    )}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            {announcement.isPinned && (
              <span className="badge bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs">
                📌 Pinned
              </span>
            )}
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{announcement.title}</h3>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-400 mb-3">
            <span>{announcement.author?.name}</span>
            <span>·</span>
            <span>{timeAgo(announcement.createdAt)}</span>
          </div>

          <div className="prose-sm">{renderContent(announcement.content)}</div>

          <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 space-y-3">
            <ReactionBar announcement={announcement} workspaceId={workspaceId} />

            <button onClick={() => setShowComments(o => !o)}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
              {announcement.comments?.length || 0} comment{announcement.comments?.length !== 1 && 's'}
              {showComments ? ' ▲' : ' ▼'}
            </button>

            {showComments && <CommentThread announcement={announcement} workspaceId={workspaceId} />}
          </div>
        </div>

        {/* Admin actions */}
        <div className="flex items-center gap-1 shrink-0">
          {canPin && (
            <button onClick={() => togglePin(workspaceId, announcement.id)}
              title={announcement.isPinned ? 'Unpin' : 'Pin'}
              className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50
                         dark:hover:bg-indigo-950/30 transition-colors">
              📌
            </button>
          )}
          {canDelete && (
            <button onClick={() => { if (confirm('Delete this announcement?')) deleteAnnouncement(workspaceId, announcement.id); }}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50
                         dark:hover:bg-red-950/30 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CreateAnnouncementModal({ workspaceId, onClose }) {
  const { createAnnouncement } = useAnnouncementStore();
  const user = useAuthStore(s => s.user);
  const [form, setForm]   = useState({ title: '', content: '', isPinned: false });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    if (!form.content.trim()) { setError('Content is required'); return; }
    setLoading(true);
    try {
      await createAnnouncement(workspaceId, form, user);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create announcement');
      setLoading(false);
    }
  };

  return (
    <Modal title="New Announcement" onClose={onClose} size="lg">
      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Title *</label>
          <input autoFocus value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Announcement title" className="input" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Content *</label>
          <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
            placeholder="Write your announcement here…" rows={6} className="input resize-none" />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.isPinned} onChange={e => setForm(f => ({ ...f, isPinned: e.target.checked }))}
            className="rounded text-indigo-600" />
          <span className="text-sm text-gray-700 dark:text-gray-300">Pin to top of feed</span>
        </label>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AnnouncementsPage() {
  const activeWorkspace = useWorkspaceStore(s => s.activeWorkspace);
  const { announcements, isLoading, fetchAnnouncements } = useAnnouncementStore();
  const canCreate = usePermission('announcement:create');
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (activeWorkspace?.id) fetchAnnouncements(activeWorkspace.id);
  }, [activeWorkspace?.id]);

  if (!activeWorkspace) return (
    <div className="flex items-center justify-center h-64">
      <p className="text-gray-400">No workspace selected</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Announcements</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {announcements.filter(a => a.isPinned).length} pinned · {announcements.length} total
          </p>
        </div>
        {canCreate && (
          <button onClick={() => setCreateOpen(true)} className="btn-primary">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New announcement
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card p-5 animate-pulse">
              <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/3 mb-3" />
              <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-full mb-2" />
              <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-3/4" />
            </div>
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-gray-400 text-sm">No announcements yet.</p>
          {canCreate && (
            <button onClick={() => setCreateOpen(true)} className="btn-primary mt-4 mx-auto">
              Create first announcement
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map(a => (
            <AnnouncementCard key={a.id} announcement={a} workspaceId={activeWorkspace.id} />
          ))}
        </div>
      )}

      {createOpen && (
        <CreateAnnouncementModal workspaceId={activeWorkspace.id} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}
