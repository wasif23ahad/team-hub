'use client';
import { useEffect, useState } from 'react';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { useGoalStore }      from '@/stores/goalStore';
import { useAuthStore }      from '@/stores/authStore';
import { usePermission }     from '@/hooks/usePermission';
import { formatDate, statusColors, cn } from '@/lib/utils';
import Modal from '@/components/ui/Modal';

const STATUS_OPTIONS = ['NOT_STARTED', 'IN_PROGRESS', 'DONE', 'BLOCKED'];
const STATUS_LABELS  = { NOT_STARTED: 'Not Started', IN_PROGRESS: 'In Progress', DONE: 'Done', BLOCKED: 'Blocked' };

function GoalCard({ goal, workspaceId }) {
  const updateGoal    = useGoalStore(s => s.updateGoal);
  const deleteGoal    = useGoalStore(s => s.deleteGoal);
  const user          = useAuthStore(s => s.user);
  const canDeleteAny  = usePermission('goal:delete:any');
  const [expanded, setExpanded] = useState(false);
  const canDelete = canDeleteAny || goal.ownerId === user?.id;

  return (
    <div className={cn('card p-5 hover:shadow-md transition-shadow', goal._pending && 'optimistic')}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{goal.title}</h3>
            <span className={cn('badge text-xs', statusColors[goal.status])}>
              {STATUS_LABELS[goal.status]}
            </span>
            {goal._pending && (
              <span className="badge bg-gray-100 dark:bg-gray-800 text-gray-500 text-xs">saving…</span>
            )}
          </div>

          {goal.description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{goal.description}</p>
          )}

          <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
            <span>Owner: {goal.owner?.name}</span>
            {goal.dueDate && <span>Due {formatDate(goal.dueDate)}</span>}
            <span>{goal._count?.actionItems} items</span>
          </div>

          {/* Progress bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span>{goal.milestones?.length} milestones</span>
              <span>{goal.progress}%</span>
            </div>
            <div className="bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
              <div
                className="bg-indigo-600 rounded-full h-1.5 transition-all duration-500"
                style={{ width: `${goal.progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <select
            value={goal.status}
            onChange={e => updateGoal(workspaceId, goal.id, { status: e.target.value })}
            className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1
                       bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300"
            onClick={e => e.stopPropagation()}
          >
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>

          <button
            onClick={() => setExpanded(o => !o)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <svg className={cn('w-4 h-4 transition-transform', expanded && 'rotate-180')}
              fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {canDelete && (
            <button
              onClick={() => { if (confirm('Delete this goal?')) deleteGoal(workspaceId, goal.id); }}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Milestones */}
      {expanded && goal.milestones?.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-2">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Milestones</p>
          {goal.milestones.map(m => (
            <div key={m.id} className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-700 dark:text-gray-300">{m.title}</p>
                <div className="bg-gray-100 dark:bg-gray-800 rounded-full h-1 mt-1">
                  <div className="bg-indigo-500 rounded-full h-1 transition-all" style={{ width: `${m.progress}%` }} />
                </div>
              </div>
              <span className="text-xs text-gray-400 shrink-0 w-8 text-right">{m.progress}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Recent updates */}
      {expanded && goal.updates?.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
            Recent updates
          </p>
          {goal.updates.slice(0, 3).map(u => (
            <div key={u.id} className="flex gap-2 mb-2">
              <div className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center
                              text-xs font-medium text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5">
                {u.author?.name[0].toUpperCase()}
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-400">{u.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateGoalModal({ workspaceId, onClose }) {
  const { createGoal } = useGoalStore();
  const user           = useAuthStore(s => s.user);
  const [form, setForm]   = useState({ title: '', description: '', dueDate: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setLoading(true);
    try {
      await createGoal(workspaceId, form, user);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create goal');
      setLoading(false);
    }
  };

  return (
    <Modal title="New Goal" onClose={onClose}>
      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Title *</label>
          <input autoFocus value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="What do you want to achieve?" className="input" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Description</label>
          <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            placeholder="More details…" rows={3} className="input resize-none" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Due date</label>
          <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
            className="input" />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Creating…' : 'Create goal'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function GoalsPage() {
  const activeWorkspace = useWorkspaceStore(s => s.activeWorkspace);
  const { goals, isLoading, fetchGoals } = useGoalStore();
  const canCreate = usePermission('goal:create');
  const [createOpen, setCreateOpen] = useState(false);
  const [filter, setFilter]         = useState('');

  useEffect(() => {
    if (activeWorkspace?.id) fetchGoals(activeWorkspace.id);
  }, [activeWorkspace?.id]);

  const filtered = filter ? goals.filter(g => g.status === filter) : goals;

  if (!activeWorkspace) return (
    <div className="flex items-center justify-center h-64">
      <p className="text-gray-400">No workspace selected</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Goals</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{goals.length} goals total</p>
        </div>
        {canCreate && (
          <button onClick={() => setCreateOpen(true)} className="btn-primary">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New goal
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {['', ...STATUS_OPTIONS].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={cn('px-3 py-1.5 rounded-full text-xs font-medium transition-colors',
              filter === s
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
            )}>
            {s ? STATUS_LABELS[s] : 'All'}
          </button>
        ))}
      </div>

      {/* Goals list */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card p-5 animate-pulse">
              <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/3 mb-3" />
              <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-gray-400 text-sm">No goals yet.</p>
          {canCreate && (
            <button onClick={() => setCreateOpen(true)} className="btn-primary mt-4 mx-auto">
              Create first goal
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(goal => (
            <GoalCard key={goal.id} goal={goal} workspaceId={activeWorkspace.id} />
          ))}
        </div>
      )}

      {createOpen && (
        <CreateGoalModal workspaceId={activeWorkspace.id} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}
