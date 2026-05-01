'use client';
import { useState } from 'react';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { useAuthStore }      from '@/stores/authStore';
import { usePermission }     from '@/hooks/usePermission';
import { cn }                from '@/lib/utils';

const ACCENT_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#06b6d4', '#3b82f6',
];

function WorkspaceForm({ workspace }) {
  const { updateWorkspace } = useWorkspaceStore();
  const [form, setForm]       = useState({
    name: workspace.name, description: workspace.description || '', accentColor: workspace.accentColor,
  });
  const [saving, setSaving]   = useState(false);
  const [saved,  setSaved]    = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateWorkspace(workspace.id, form);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Workspace name</label>
        <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="input" />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Description</label>
        <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
          placeholder="What does this workspace do?" className="input" />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">Accent color</label>
        <div className="flex gap-2 flex-wrap">
          {ACCENT_COLORS.map(c => (
            <button key={c} type="button" onClick={() => setForm(f => ({ ...f, accentColor: c }))}
              className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
              style={{
                backgroundColor: c,
                borderColor: form.accentColor === c ? '#6366f1' : 'transparent',
                boxShadow: form.accentColor === c ? `0 0 0 2px white, 0 0 0 4px ${c}` : 'none',
              }} />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 pt-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {saved && <span className="text-sm text-green-600 dark:text-green-400">✓ Saved!</span>}
      </div>
    </form>
  );
}

function MemberRow({ member, workspaceId, isMe }) {
  const { removeMember, changeMemberRole } = useWorkspaceStore();
  const canManage = usePermission('member:role:change');

  return (
    <div className="flex items-center gap-3 py-3 border-b border-gray-100 dark:border-gray-800 last:border-0">
      <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center
                      text-sm font-medium text-indigo-700 dark:text-indigo-300 shrink-0">
        {member.user.name[0].toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 dark:text-white">{member.user.name} {isMe && '(you)'}</p>
        <p className="text-xs text-gray-400">{member.user.email}</p>
      </div>
      {canManage && !isMe ? (
        <select
          value={member.role}
          onChange={e => changeMemberRole(workspaceId, member.user.id, e.target.value)}
          className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1
                     bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300"
        >
          <option value="MEMBER">Member</option>
          <option value="ADMIN">Admin</option>
        </select>
      ) : (
        <span className="badge bg-gray-100 dark:bg-gray-800 text-gray-500 text-xs">{member.role}</span>
      )}
      {canManage && !isMe && (
        <button
          onClick={() => { if (confirm(`Remove ${member.user.name}?`)) removeMember(workspaceId, member.user.id); }}
          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

function InviteForm({ workspaceId }) {
  const { inviteMember } = useWorkspaceStore();
  const [email, setEmail] = useState('');
  const [role,  setRole]  = useState('MEMBER');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await inviteMember(workspaceId, email.trim(), role);
      setEmail('');
      setStatus('success');
    } catch (err) {
      setStatus('error:' + (err.response?.data?.error || 'Failed to invite'));
    } finally {
      setLoading(false);
      setTimeout(() => setStatus(''), 3000);
    }
  };

  return (
    <form onSubmit={handleInvite} className="flex gap-2">
      <input
        type="email"
        value={email}
        onChange={e => setEmail(e.target.value)}
        placeholder="colleague@company.com"
        className="input flex-1"
      />
      <select value={role} onChange={e => setRole(e.target.value)}
        className="input w-32">
        <option value="MEMBER">Member</option>
        <option value="ADMIN">Admin</option>
      </select>
      <button type="submit" disabled={loading} className="btn-primary">
        {loading ? 'Inviting…' : 'Invite'}
      </button>
      {status === 'success' && <span className="self-center text-sm text-green-600">✓ Invited!</span>}
      {status.startsWith('error') && <span className="self-center text-sm text-red-600">{status.slice(6)}</span>}
    </form>
  );
}

export default function SettingsPage() {
  const { activeWorkspace, members } = useWorkspaceStore();
  const user      = useAuthStore(s => s.user);
  const canUpdate = usePermission('workspace:update');
  const canInvite = usePermission('member:invite');
  const [tab, setTab] = useState('general');

  if (!activeWorkspace) return (
    <div className="flex items-center justify-center h-64">
      <p className="text-gray-400">No workspace selected</p>
    </div>
  );

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Settings</h1>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {[['general', 'General'], ['members', 'Members']].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={cn('px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
              tab === id
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            )}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Workspace settings</h2>
          {canUpdate ? (
            <WorkspaceForm workspace={activeWorkspace} />
          ) : (
            <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
              <div><span className="font-medium text-gray-900 dark:text-white">Name: </span>{activeWorkspace.name}</div>
              <div><span className="font-medium text-gray-900 dark:text-white">Description: </span>{activeWorkspace.description || '—'}</div>
              <p className="text-xs text-gray-400 mt-4">Only admins can edit workspace settings.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'members' && (
        <div className="space-y-4">
          {canInvite && (
            <div className="card p-6">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Invite member</h2>
              <InviteForm workspaceId={activeWorkspace.id} />
            </div>
          )}

          <div className="card p-6">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
              Members · {members.length}
            </h2>
            <div>
              {members.map(m => (
                <MemberRow
                  key={m.user.id}
                  member={m}
                  workspaceId={activeWorkspace.id}
                  isMe={m.user.id === user?.id}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
