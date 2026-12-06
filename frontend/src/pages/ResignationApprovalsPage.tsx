import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  extractErrorMessage,
  fetchResignationQueue,
  hrApproveResignation,
  hrRejectResignation,
  managerApproveResignation,
  managerRejectResignation,
} from '../lib/api';
import type { ResignationRecord, ResignationStatus } from '../lib/types';

function badgeFor(status: ResignationStatus) {
  switch (status) {
    case 'PENDING_MANAGER':
      return {
        label: 'Pending Manager',
        cls: 'border-[#C99738]/40 bg-[#FBF4E4] text-[#8F6518] dark:bg-[#2F2513] dark:text-[#F0C478]',
      };
    case 'PENDING_HR':
      return {
        label: 'Pending HR Final',
        cls: 'border-[#1B4D3E]/30 bg-[#E7F0EC] text-[#1B4D3E] dark:bg-[#1E3B30] dark:text-[#8CE0B8]',
      };
    case 'APPROVED':
      return {
        label: 'Approved (Resigned)',
        cls: 'border-[#1B4D3E]/30 bg-[#1B4D3E] text-[#FDFCF9]',
      };
    case 'REJECTED':
      return {
        label: 'Rejected',
        cls: 'border-[#C45D3E]/35 bg-[#FBECE7] text-[#A84A2E] dark:bg-[#311B16] dark:text-[#F29B8E]',
      };
    case 'WITHDRAWN':
      return {
        label: 'Withdrawn',
        cls: 'border-[#D8CFC0] bg-[#EFEAE0] text-[#5E584F] dark:bg-[#24211D] dark:text-[#ACA396]',
      };
  }
}

export function ResignationApprovalsPage() {
  const { hasAnyRole } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const isHrOrAdmin = hasAnyRole('ADMIN', 'HR');
  const isManagerOrAdmin = hasAnyRole('ADMIN', 'MANAGER');

  const [filter, setFilter] = useState<'ACTIONABLE' | 'ALL'>('ACTIONABLE');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [finalDates, setFinalDates] = useState<Record<string, string>>({});

  const { data: queue = [], isLoading } = useQuery({
    queryKey: ['resignation-queue'],
    queryFn: fetchResignationQueue,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['resignation-queue'] });
    queryClient.invalidateQueries({ queryKey: ['employees-all'] });
    queryClient.invalidateQueries({ queryKey: ['employees'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const mgrApproveMut = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) =>
      managerApproveResignation(id, comment),
    onSuccess: () => {
      invalidateAll();
      notify('Manager approval recorded — forwarded to HR for final decision.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const mgrRejectMut = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) =>
      managerRejectResignation(id, comment),
    onSuccess: () => {
      invalidateAll();
      notify('Resignation declined at Manager stage.', 'info');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const hrApproveMut = useMutation({
    mutationFn: ({ id, finalLastWorkingDate, comment }: { id: string; finalLastWorkingDate?: string; comment?: string }) =>
      hrApproveResignation(id, { finalLastWorkingDate, comment }),
    onSuccess: () => {
      invalidateAll();
      notify('Final approval complete — employee marked RESIGNED and login deactivated.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const hrRejectMut = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) =>
      hrRejectResignation(id, comment),
    onSuccess: () => {
      invalidateAll();
      notify('Resignation declined by HR.', 'info');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  function canTakeAction(r: ResignationRecord): boolean {
    if (r.status === 'PENDING_MANAGER' && isManagerOrAdmin) return true;
    if (r.status === 'PENDING_HR' && isHrOrAdmin) return true;
    return false;
  }

  const displayed = useMemo(() => {
    if (filter === 'ALL') return queue;
    return queue.filter((r) => canTakeAction(r));
  }, [queue, filter, isHrOrAdmin, isManagerOrAdmin]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-5 dark:border-[#2A2621]">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#8B8275]">
            2-Stage Offboarding Queue
          </div>
          <h1 className="mt-0.5 font-editorial text-3xl font-semibold tracking-tight text-[#1A1815] dark:text-[#F4EFE6]">
            Resignation Approvals
          </h1>
          <p className="mt-1 text-sm text-[#665F55] dark:text-[#9A9184]">
            Stage 1: Manager review &amp; handover sign-off → Stage 2: HR final approval &amp; account deactivation.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[#E2DAC8] bg-[#EFEAE0]/70 p-1 text-xs dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <button
            type="button"
            onClick={() => setFilter('ACTIONABLE')}
            className={`rounded-full px-4 py-1.5 font-semibold transition ${
              filter === 'ACTIONABLE'
                ? 'bg-[#1B4D3E] text-[#FDFCF9] dark:bg-[#2C6E58]'
                : 'text-[#5E584F] dark:text-[#ACA396]'
            }`}
          >
            Action Required ({queue.filter(canTakeAction).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`rounded-full px-4 py-1.5 font-semibold transition ${
              filter === 'ALL'
                ? 'bg-[#1B4D3E] text-[#FDFCF9] dark:bg-[#2C6E58]'
                : 'text-[#5E584F] dark:text-[#ACA396]'
            }`}
          >
            All Requests ({queue.length})
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-10 text-center text-sm text-[#7A7267] dark:border-[#2E2A24] dark:bg-[#1B1916]">
          Loading resignation queue…
        </div>
      ) : displayed.length === 0 ? (
        <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-10 text-center text-sm text-[#8B8275] dark:border-[#2E2A24] dark:bg-[#1B1916]">
          No resignation requests in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((r) => {
            const badge = badgeFor(r.status);
            const showManagerControls = r.status === 'PENDING_MANAGER' && isManagerOrAdmin;
            const showHrControls = r.status === 'PENDING_HR' && isHrOrAdmin;
            const commentVal = comments[r.id] ?? '';
            const finalDateVal = finalDates[r.id] ?? r.requestedLastWorkingDate;

            return (
              <article
                key={r.id}
                className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-mono text-xs text-[#7A7267]">
                        {r.employeeCode} · {r.departmentName || 'Unassigned'} · {r.designationTitle || 'Staff'}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-editorial text-xl font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                      {r.employeeName}{' '}
                      <span className="font-mono text-xs font-normal text-[#7A7267]">({r.workEmail})</span>
                    </h2>
                    <p className="mt-2 text-sm text-[#2D2924] dark:text-[#E6DFD3]">{r.reason}</p>
                  </div>

                  <div className="text-right font-mono text-xs text-[#5E584F] dark:text-[#ACA396]">
                    <div>Requested LWD: <strong>{r.requestedLastWorkingDate}</strong></div>
                    {r.finalLastWorkingDate && (
                      <div className="text-[#1B4D3E] dark:text-[#7CC8AA]">
                        Final LWD: <strong>{r.finalLastWorkingDate}</strong>
                      </div>
                    )}
                    {r.reportingManagerName && (
                      <div className="mt-1 text-[11px] text-[#8B8275]">
                        Manager: {r.reportingManagerName}
                      </div>
                    )}
                  </div>
                </div>

                {/* Previous Stage Notes */}
                {(r.managerReviewerName || r.hrReviewerName) && (
                  <div className="mt-4 flex flex-wrap gap-4 border-t border-[#EFE9DC] pt-3 text-xs text-[#665F55] dark:border-[#28241F] dark:text-[#ACA396]">
                    {r.managerReviewerName && (
                      <div>
                        <strong>Manager ({r.managerReviewerName}):</strong>{' '}
                        {r.managerComment || 'Reviewed'}
                      </div>
                    )}
                    {r.hrReviewerName && (
                      <div>
                        <strong>HR ({r.hrReviewerName}):</strong> {r.hrComment || 'Reviewed'}
                      </div>
                    )}
                  </div>
                )}

                {/* Stage 1 Controls: Manager */}
                {showManagerControls && (
                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#EFE9DC] pt-4 dark:border-[#28241F]">
                    <input
                      type="text"
                      placeholder="Optional manager handover note…"
                      value={commentVal}
                      onChange={(e) => setComments((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      className="min-w-[240px] flex-1 rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3.5 py-2 text-xs text-[#1A1815] focus:border-[#1B4D3E] focus:outline-none dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6]"
                    />
                    <button
                      type="button"
                      disabled={mgrApproveMut.isPending}
                      onClick={() => mgrApproveMut.mutate({ id: r.id, comment: commentVal })}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4D3E] px-4 py-2 text-xs font-semibold text-[#FDFCF9] transition hover:bg-[#13382D] disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve &amp; Forward to HR
                    </button>
                    <button
                      type="button"
                      disabled={mgrRejectMut.isPending}
                      onClick={() => mgrRejectMut.mutate({ id: r.id, comment: commentVal })}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C45D3E]/40 px-4 py-2 text-xs font-semibold text-[#C45D3E] transition hover:bg-[#C45D3E] hover:text-white disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}

                {/* Stage 2 Controls: HR Final Call */}
                {showHrControls && (
                  <div className="mt-5 space-y-3 border-t border-[#EFE9DC] pt-4 dark:border-[#28241F]">
                    <div className="flex items-center gap-2 text-xs text-[#A84A2E] dark:text-[#F29B8E]">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>
                        Final HR approval will mark <strong>{r.employeeName}</strong> as{' '}
                        <strong>RESIGNED</strong> and immediately deactivate their login.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <label className="font-mono text-[10px] uppercase text-[#7A7267]">
                          Final LWD
                        </label>
                        <input
                          type="date"
                          value={finalDateVal}
                          onChange={(e) =>
                            setFinalDates((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                          className="rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3 py-1.5 font-mono text-xs text-[#1A1815] dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6]"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="HR exit remarks…"
                        value={commentVal}
                        onChange={(e) =>
                          setComments((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                        className="min-w-[200px] flex-1 rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3.5 py-2 text-xs text-[#1A1815] focus:border-[#1B4D3E] focus:outline-none dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6]"
                      />
                      <button
                        type="button"
                        disabled={hrApproveMut.isPending}
                        onClick={() =>
                          hrApproveMut.mutate({
                            id: r.id,
                            finalLastWorkingDate: finalDateVal,
                            comment: commentVal,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#C45D3E] px-4 py-2 text-xs font-semibold text-[#FDFCF9] transition hover:bg-[#A84A2E] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Final Approve &amp; Offboard
                      </button>
                      <button
                        type="button"
                        disabled={hrRejectMut.isPending}
                        onClick={() => hrRejectMut.mutate({ id: r.id, comment: commentVal })}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC0] px-4 py-2 text-xs font-semibold text-[#464038] transition hover:border-[#C45D3E] hover:text-[#C45D3E] disabled:opacity-60 dark:border-[#36312A] dark:text-[#CFC6B8]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
