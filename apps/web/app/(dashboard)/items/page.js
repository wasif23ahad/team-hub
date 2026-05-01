'use client';
import { useEffect, useState } from 'react';
import {
  DndContext, DragOverlay, closestCenter,
  KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates,
  verticalListSortingStrategy, useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { useItemStore }      from '@/stores/itemStore';
import { useAuthStore }      from '@/stores/authStore';
import { usePermission }     from '@/hooks/usePermission';
import { cn, formatDate, priorityColors, statusColors } from '@/lib/utils';
import Modal from '@/components/ui/Modal';

const COLUMNS = [
  { id: 'TODO',        label: 'To Do',       color: 'bg-gray-400' },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'bg-blue-500' },
  { id: 'IN_REVIEW',   label: 'In Review',   color: 'bg-purple-500' },
  { id: 'DONE',        label: 'Done',        color: 'bg-green-500' },
];

const PRIORITY_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' };

function ItemCard({ item, overlay = false }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        'bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3',
        'cursor-grab active:cursor-grabbing select-none',
        isDragging && 'opacity-40 shadow-xl',
        overlay && 'shadow-2xl rotate-1',
        item._pending && 'opacity-60'
      )}
    >
      <p className="text-sm font-medium text-gray-900 dark:text-white mb-1.5 line-clamp-2">{item.title}</p>
      <div className="flex items-center justify-between gap-2">
        <span className={cn('badge text-xs', priorityColors[item.priority])}>
          {PRIORITY_LABELS[item.priority]}
        </span>
        {item.dueDate && (
          <span className="text-xs text-gray-400">{formatDate(item.dueDate, { month: 'short', day: 'numeric' })}</span>
        )}
      </div>
      {item.assignee && (
        <div className="flex items-center gap-1.5 mt-2">
          <div className="w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center
                          text-xs font-medium text-indigo-700 dark:text-indigo-300">
            {item.assignee.name[0].toUpperCase()}
          </div>
          <span className="text-xs text-gray-400">{item.assignee.name}</span>
        </div>
      )}
    </div>
  );
}

function KanbanColumn({ column, items }) {
  return (
    <div className="flex flex-col min-w-[260px] max-w-[260px]">
      <div className="flex items-center gap-2 mb-3">
        <div className={cn('w-2 h-2 rounded-full', column.color)} />
        <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
          {column.label}
        </span>
        <span className="ml-auto badge bg-gray-100 dark:bg-gray-800 text-gray-500 text-xs">
          {items.length}
        </span>
      </div>
      <div className="flex-1 bg-gray-50 dark:bg-gray-900/50 rounded-xl p-2 min-h-[400px] space-y-2">
        <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
          {items.map(item => <ItemCard key={item.id} item={item} />)}
        </SortableContext>
      </div>
    </div>
  );
}

function CreateItemModal({ workspaceId, onClose }) {
  const { createItem } = useItemStore();
  const user           = useAuthStore(s => s.user);
  const members        = useWorkspaceStore(s => s.members);

  const [form, setForm]   = useState({ title: '', description: '', priority: 'MEDIUM', dueDate: '', assigneeId: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setLoading(true);
    try {
      await createItem(workspaceId, form, user);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create item');
      setLoading(false);
    }
  };

  return (
    <Modal title="New Action Item" onClose={onClose}>
      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Title *</label>
          <input autoFocus value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="What needs to be done?" className="input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Priority</label>
            <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} className="input">
              {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map(p => (
                <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Due date</label>
            <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} className="input" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Assignee</label>
          <select value={form.assigneeId} onChange={e => setForm(f => ({ ...f, assigneeId: e.target.value }))} className="input">
            <option value="">Unassigned</option>
            {members.map(m => <option key={m.user.id} value={m.user.id}>{m.user.name}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Creating…' : 'Create item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function ItemsPage() {
  const activeWorkspace = useWorkspaceStore(s => s.activeWorkspace);
  const { items, view, isLoading, fetchItems, updateItemStatus, setView, getKanbanColumns } = useItemStore();
  const canCreate = usePermission('item:create');
  const [createOpen, setCreateOpen] = useState(false);
  const [activeId,   setActiveId]   = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (activeWorkspace?.id) fetchItems(activeWorkspace.id);
  }, [activeWorkspace?.id]);

  const columns     = getKanbanColumns();
  const activeItem  = activeId ? items.find(i => i.id === activeId) : null;

  const handleDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (!over || active.id === over.id) return;

    // Find which column the dropped item belongs to
    const targetColumn = COLUMNS.find(col => columns[col.id]?.some(i => i.id === over.id));
    if (!targetColumn) return;

    const item = items.find(i => i.id === active.id);
    if (item && item.status !== targetColumn.id) {
      updateItemStatus(activeWorkspace.id, active.id, targetColumn.id);
    }
  };

  if (!activeWorkspace) return (
    <div className="flex items-center justify-center h-64">
      <p className="text-gray-400">No workspace selected</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Action Items</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} total items</p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
            {[['kanban', 'Board'], ['list', 'List']].map(([v, label]) => (
              <button key={v} onClick={() => setView(v)}
                className={cn('px-3 py-1.5 text-xs font-medium transition-colors',
                  view === v
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                )}>
                {label}
              </button>
            ))}
          </div>

          {canCreate && (
            <button onClick={() => setCreateOpen(true)} className="btn-primary">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New item
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex gap-4">
          {COLUMNS.map(c => (
            <div key={c.id} className="w-64 space-y-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-20 animate-pulse" />
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-20 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />
              ))}
            </div>
          ))}
        </div>
      ) : view === 'kanban' ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={({ active }) => setActiveId(active.id)}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto pb-4">
            {COLUMNS.map(col => (
              <KanbanColumn key={col.id} column={col} items={columns[col.id] || []} />
            ))}
          </div>
          <DragOverlay>
            {activeItem && <ItemCard item={activeItem} overlay />}
          </DragOverlay>
        </DndContext>
      ) : (
        /* List view */
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {['Title', 'Status', 'Priority', 'Assignee', 'Due Date'].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {items.map(item => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{item.title}</td>
                  <td className="px-4 py-3">
                    <span className={cn('badge', statusColors[item.status])}>
                      {item.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('badge', priorityColors[item.priority])}>
                      {PRIORITY_LABELS[item.priority]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                    {item.assignee?.name || '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                    {item.dueDate ? formatDate(item.dueDate, { month: 'short', day: 'numeric' }) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && (
            <div className="text-center py-12 text-gray-400 text-sm">No action items yet.</div>
          )}
        </div>
      )}

      {createOpen && (
        <CreateItemModal workspaceId={activeWorkspace.id} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}
