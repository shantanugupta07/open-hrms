import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Building2, Calendar, Clock } from 'lucide-react';
import { fetchMyProjectAllocations } from '../lib/api';

export function MyProjectsPage() {
  const { data: allocations = [], isLoading } = useQuery({
    queryKey: ['my-project-allocations'],
    queryFn: fetchMyProjectAllocations,
  });

  const totalAllocPct = allocations.reduce((sum, a) => sum + a.allocationPercent, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Projects &amp; Clients</h1>
          <p className="text-sm text-slate-500">
            Active project engagements, client assignments, and your role allocation
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs">
            <span className="text-slate-500">Total Allocation: </span>
            <span className="font-bold text-indigo-700">{totalAllocPct}%</span>
          </div>
          <Link
            to="/timesheets"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Clock className="h-4 w-4" />
            Log Timesheet
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading your assigned projects…
        </div>
      ) : allocations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-800">No active project assignments</h2>
          <p className="mt-1 text-sm text-slate-500">
            Once your manager assigns you to a client project, it will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {allocations.map((a) => (
            <div
              key={a.allocationId}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                        {a.projectCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          a.projectStatus === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {a.projectStatus}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">{a.projectName}</h2>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
                    {a.projectType.replaceAll('_', ' ')}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-slate-400" />
                    <span>
                      Client: <strong className="text-slate-800">{a.clientName}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-slate-400" />
                    <span>
                      Your Role: <strong className="text-slate-800">{a.roleOnProject || 'Team Member'}</strong>
                    </span>
                  </div>
                  {(a.startDate || a.endDate) && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {a.startDate || 'Ongoing'} → {a.endDate || 'Present'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-600">Time Allocation</span>
                    <span className="font-semibold text-indigo-700">{a.allocationPercent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${Math.min(100, a.allocationPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
                <Link
                  to="/timesheets"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Log hours on this project <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
