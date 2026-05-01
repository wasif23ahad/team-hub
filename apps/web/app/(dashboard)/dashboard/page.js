'use client';
import { useEffect, useState } from 'react';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api } from '@/lib/api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

function StatCard({ label, value, sub, color = 'indigo' }) {
  const colors = {
    indigo: 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400',
    green:  'bg-green-50  dark:bg-green-950/30  text-green-700  dark:text-green-400',
    amber:  'bg-amber-50  dark:bg-amber-950/30  text-amber-700  dark:text-amber-400',
    red:    'bg-red-50    dark:bg-red-950/30    text-red-700    dark:text-red-400',
  };
  return (
    <div className="card p-5">
      <div className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium mb-3 ${colors[color]}`}>
        {label}
      </div>
      <p className="text-3xl font-bold text-gray-900 dark:text-white">{value ?? '—'}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const activeWorkspace = useWorkspaceStore(s => s.activeWorkspace);
  const [stats, setStats] = useState(null);
  const [chart, setChart] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace?.id) return;
    const load = async () => {
      setLoading(true);
      const [s, c] = await Promise.all([
        api.get(`/workspaces/${activeWorkspace.id}/analytics/stats`),
        api.get(`/workspaces/${activeWorkspace.id}/analytics/chart`),
      ]);
      setStats(s.data.stats);
      setChart(c.data.chart);
      setLoading(false);
    };
    load();
  }, [activeWorkspace?.id]);

  const handleExport = () => {
    window.open(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/workspaces/${activeWorkspace.id}/analytics/export`,
      '_blank'
    );
  };

  if (!activeWorkspace) return (
    <div className="flex items-center justify-center h-64">
      <p className="text-gray-400">No workspace selected</p>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {activeWorkspace.name} · Overview
          </p>
        </div>
        <button onClick={handleExport} className="btn-secondary text-xs gap-1.5">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Export CSV
        </button>
      </div>

      {/* Stats grid */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card p-5 animate-pulse">
              <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-20 mb-3" />
              <div className="h-8 bg-gray-200 dark:bg-gray-800 rounded w-12" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Goals"          value={stats?.totalGoals}        color="indigo" />
          <StatCard label="Completed This Week"  value={stats?.completedThisWeek} color="green"
            sub={`${stats?.completionRate}% overall rate`} />
          <StatCard label="Overdue Goals"        value={stats?.overdueGoals}      color="red" />
          <StatCard label="Active Members"       value={stats?.activeMembers}     color="amber" />
        </div>
      )}

      {/* Chart */}
      <div className="card p-6">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          Completions — last 8 weeks
        </h2>
        {loading ? (
          <div className="h-56 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chart} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(107,114,128,0.15)" />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: 'var(--tw-bg-opacity, #fff)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="goals" name="Goals" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="items" name="Action Items" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Action Items
          </h3>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.completedItems}</span>
            <span className="text-sm text-gray-400 mb-0.5">/ {stats?.totalItems} total</span>
          </div>
          <div className="mt-3 bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
            <div
              className="bg-indigo-600 rounded-full h-1.5 transition-all"
              style={{ width: `${stats?.completionRate || 0}%` }}
            />
          </div>
        </div>
        <div className="card p-5">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Workspace health
          </h3>
          <div className="space-y-2">
            {[
              { label: 'On track',  pct: Math.max(0, 100 - (stats?.overdueGoals / Math.max(1, stats?.totalGoals)) * 100), color: 'bg-green-500' },
              { label: 'Overdue',   pct: (stats?.overdueGoals / Math.max(1, stats?.totalGoals)) * 100, color: 'bg-red-500' },
            ].map(({ label, pct, color }) => (
              <div key={label}>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{label}</span>
                  <span>{Math.round(pct)}%</span>
                </div>
                <div className="bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
                  <div className={`${color} rounded-full h-1.5`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
