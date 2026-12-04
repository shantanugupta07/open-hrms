import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  List,
  Network,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonCardGrid } from '../components/ui/Skeleton';
import { fetchOrgTree } from '../lib/api';
import type { OrgTreeNode } from '../lib/types';

const DEPT_ACCENTS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-sky-500',
  'bg-rose-500',
];

function accentForDept(dept: string | null): string {
  if (!dept) return 'bg-slate-400';
  let hash = 0;
  for (let i = 0; i < dept.length; i++) hash = (hash * 31 + dept.charCodeAt(i)) | 0;
  return DEPT_ACCENTS[Math.abs(hash) % DEPT_ACCENTS.length];
}

function VisualOrgNode({
  node,
  collapsedIds,
  toggleCollapse,
}: {
  node: OrgTreeNode;
  collapsedIds: Set<string>;
  toggleCollapse: (id: string) => void;
}) {
  const hasChildren = node.directReports.length > 0;
  const isCollapsed = collapsedIds.has(node.id);

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex flex-col items-center">
        <div className="group relative w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md">
          <div className={`h-1.5 w-full ${accentForDept(node.departmentName)}`} />
          <Link to={`/employees/${node.id}`} className="block p-3.5">
            <div className="flex items-center gap-2.5">
              <Avatar name={node.fullName} avatarUrl={node.avatarUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-slate-900 group-hover:text-indigo-600">
                  {node.fullName}
                </div>
                <div className="truncate text-[11px] text-slate-500">
                  {node.designationTitle || 'No designation'}
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px]">
              <span className="truncate font-medium text-slate-500">
                {node.departmentName || 'Unassigned'}
              </span>
              <span className="font-mono font-semibold text-slate-400">{node.employeeCode}</span>
            </div>
          </Link>
        </div>

        {hasChildren && (
          <button
            type="button"
            onClick={() => toggleCollapse(node.id)}
            title={isCollapsed ? 'Expand direct reports' : 'Collapse direct reports'}
            className="z-10 -mt-2.5 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50"
          >
            {isCollapsed ? (
              <ChevronRight className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
            <span>{node.directReports.length}</span>
          </button>
        )}
      </div>

      {hasChildren && !isCollapsed && (
        <>
          <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />
          <div className="relative flex items-start justify-center gap-5">
            {node.directReports.length > 1 && (
              <div
                className="pointer-events-none absolute top-0 h-px bg-slate-300 dark:bg-slate-700"
                style={{
                  left: '7rem',
                  right: '7rem',
                }}
              />
            )}
            {node.directReports.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />
                <VisualOrgNode
                  node={child}
                  collapsedIds={collapsedIds}
                  toggleCollapse={toggleCollapse}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ListTreeCard({ node, depth = 0 }: { node: OrgTreeNode; depth?: number }) {
  return (
    <div className={depth > 0 ? 'ml-6 border-l-2 border-indigo-100 pl-4 pt-3' : 'pt-3'}>
      <Link
        to={`/employees/${node.id}`}
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs transition hover:border-indigo-300"
      >
        <div className="flex items-center gap-3">
          <Avatar name={node.fullName} avatarUrl={node.avatarUrl} size="sm" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900">{node.fullName}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                {node.employeeCode}
              </span>
            </div>
            <div className="text-xs text-slate-500">
              {node.designationTitle || 'No designation'} · {node.departmentName || 'No department'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {node.directReports.length > 0 && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {node.directReports.length} direct{' '}
              {node.directReports.length === 1 ? 'report' : 'reports'}
            </span>
          )}
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
            {node.employmentStatus}
          </span>
        </div>
      </Link>

      {node.directReports.length > 0 && (
        <div>
          {node.directReports.map((child) => (
            <ListTreeCard key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

function collectParentIds(nodes: OrgTreeNode[], acc = new Set<string>()): Set<string> {
  for (const n of nodes) {
    if (n.directReports.length > 0) {
      acc.add(n.id);
      collectParentIds(n.directReports, acc);
    }
  }
  return acc;
}

export function OrgTreePage() {
  const [viewMode, setViewMode] = useState<'visual' | 'list'>('visual');
  const [zoom, setZoom] = useState(1);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const { data: roots = [], isLoading } = useQuery({
    queryKey: ['org-tree'],
    queryFn: fetchOrgTree,
  });

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Organization Hierarchy
          </h1>
          <p className="text-sm text-slate-500">
            Interactive reporting chart — click any card to open their full profile &amp; career
            history
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'visual' && roots.length > 0 && (
            <>
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-xs">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
                  title="Zoom out"
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 font-mono text-[11px] font-semibold text-slate-600">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.15).toFixed(2)))}
                  title="Zoom in"
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setCollapsedIds((prev) =>
                    prev.size > 0 ? new Set() : collectParentIds(roots),
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              >
                {collapsedIds.size > 0 ? 'Expand All' : 'Collapse All'}
              </button>
            </>
          )}

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'visual'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              Chart
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <SkeletonCardGrid count={6} />
      ) : roots.length === 0 ? (
        <EmptyState
          icon={Network}
          title="No reporting hierarchy yet"
          description="Onboard employees and assign reporting managers to visualize your organization chart."
        />
      ) : viewMode === 'visual' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-8 shadow-xs">
          <div
            className="inline-flex min-w-full flex-col items-center gap-10 transition-transform duration-200"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          >
            {roots.map((root) => (
              <VisualOrgNode
                key={root.id}
                node={root}
                collapsedIds={collapsedIds}
                toggleCollapse={toggleCollapse}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {roots.map((root) => (
            <ListTreeCard key={root.id} node={root} />
          ))}
        </div>
      )}
    </div>
  );
}
