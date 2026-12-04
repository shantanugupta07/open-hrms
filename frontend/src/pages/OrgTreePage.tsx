import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { fetchOrgTree } from '../lib/api';
import type { OrgTreeNode } from '../lib/types';

function TreeCard({ node, depth = 0 }: { node: OrgTreeNode; depth?: number }) {
  return (
    <div className={depth > 0 ? 'ml-6 border-l-2 border-indigo-100 pl-4 pt-3' : 'pt-3'}>
      <Link
        to={`/employees/${node.id}`}
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs transition hover:border-indigo-300"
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
              {node.directReports.length} direct {node.directReports.length === 1 ? 'report' : 'reports'}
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
            <TreeCard key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function OrgTreePage() {
  const { data: roots = [], isLoading } = useQuery({
    queryKey: ['org-tree'],
    queryFn: fetchOrgTree,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Organization Hierarchy</h1>
        <p className="text-sm text-slate-500">
          Reporting tree assembled in O(n) time from employee manager links. Click any employee to edit their profile or manager.
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading organization chart…
        </div>
      ) : roots.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No employees found yet. Onboard employees from the Employee Directory.
        </div>
      ) : (
        <div className="space-y-2">
          {roots.map((root) => (
            <TreeCard key={root.id} node={root} />
          ))}
        </div>
      )}
    </div>
  );
}
