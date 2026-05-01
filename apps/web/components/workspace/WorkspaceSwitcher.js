'use client';
import { useState } from 'react';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import CreateWorkspaceModal  from './CreateWorkspaceModal';
import { cn } from '@/lib/utils';

export default function WorkspaceSwitcher() {
  const { workspaces, activeWorkspace, setActiveWorkspace } = useWorkspaceStore();
  const [open,       setOpen]       = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      <div className="px-2 py-2 border-b border-gray-200 dark:border-gray-800">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left
                     hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors group"
        >
          {/* Color swatch */}
          <div
            className="w-6 h-6 rounded-md shrink-0"
            style={{ backgroundColor: activeWorkspace?.accentColor || '#6366f1' }}
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
              {activeWorkspace?.name || 'Select workspace'}
            </p>
            <p className="text-xs text-gray-400 truncate">{activeWorkspace?.description || ''}</p>
          </div>
          <svg className={cn('w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform', open && 'rotate-180')}
            fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && (
          <div className="mt-1 space-y-0.5">
            {workspaces.map(w => (
              <button
                key={w.id}
                onClick={() => { setActiveWorkspace(w.id); setOpen(false); }}
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors text-sm',
                  activeWorkspace?.id === w.id
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                )}
              >
                <div className="w-4 h-4 rounded shrink-0"
                  style={{ backgroundColor: w.accentColor || '#6366f1' }} />
                <span className="truncate">{w.name}</span>
              </button>
            ))}

            <button
              onClick={() => { setCreateOpen(true); setOpen(false); }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm
                         text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30
                         transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New workspace
            </button>
          </div>
        )}
      </div>

      {createOpen && <CreateWorkspaceModal onClose={() => setCreateOpen(false)} />}
    </>
  );
}
