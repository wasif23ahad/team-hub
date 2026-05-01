'use client';
import { useEffect, useState } from 'react';
import { useRouter }           from 'next/navigation';
import { useAuthStore }        from '@/stores/authStore';
import { useWorkspaceStore }   from '@/stores/workspaceStore';
import { useWorkspaceSocket }  from '@/hooks/useSocket';
import Sidebar                 from '@/components/shared/Sidebar';
import Header                  from '@/components/shared/Header';

function WorkspaceSocketBridge({ workspaceId }) {
  useWorkspaceSocket(workspaceId);
  return null;
}

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const { user, isLoading, fetchMe }            = useAuthStore();
  const { activeWorkspace, fetchWorkspaces, setActiveWorkspace } = useWorkspaceStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [bootstrapped, setBootstrapped] = useState(false);

  // Bootstrap: get current user + workspaces on mount
  useEffect(() => {
    const init = async () => {
      await fetchMe();
      const workspaces = await fetchWorkspaces();

      if (workspaces.length > 0) {
        const savedId = typeof window !== 'undefined'
          ? localStorage.getItem('activeWorkspaceId')
          : null;
        const target = workspaces.find(w => w.id === savedId) || workspaces[0];
        await setActiveWorkspace(target.id);
      }
      setBootstrapped(true);
    };
    init();
  }, []);

  // Redirect if not authenticated after load
  useEffect(() => {
    if (!isLoading && !user && bootstrapped) {
      router.push('/login');
    }
  }, [isLoading, user, bootstrapped]);

  if (!bootstrapped || isLoading || !user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading workspace…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex">
      {activeWorkspace && (
        <WorkspaceSocketBridge workspaceId={activeWorkspace.id} />
      )}

      {/* Sidebar */}
      <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} />

      {/* Main content */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${sidebarOpen ? 'ml-64' : 'ml-16'}`}>
        <Header onMenuClick={() => setSidebarOpen(o => !o)} />
        <main className="flex-1 p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
