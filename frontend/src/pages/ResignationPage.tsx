import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock, Send, Undo2, XCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  extractErrorMessage,
  fetchMyResignations,
  submitResignation,
  withdrawResignation,
} from '../lib/api';
import type { ResignationRecord, ResignationStatus } from '../lib/types';

function defaultExitDate(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString().slice(0, 10);
}

function statusPill(status: ResignationStatus) {
  switch (status) {
    case 'PENDING_MANAGER':
      return {
        label: 'Awaiting Manager',
        cls: 'border-[#C99738]/40 bg-[#FBF4E4] text-[#8F6518] dark:bg-[#2F2513] dark:text-[#F0C478]',
      };
    case 'PENDING_HR':
      return {
        label: 'Awaiting HR Final Call',
        cls: 'border-[#1B4D3E]/30 bg-[#E7F0EC] text-[#1B4D3E] dark:bg-[#1E3B30] dark:text-[#8CE0B8]',
      };
    case 'APPROVED':
      return {
        label: 'Approved & Offboarded',
        cls: 'border-[#1B4D3E]/30 bg-[#1B4D3E] text-[#FDFCF9]',
      };
    case 'REJECTED':
      return {
        label: 'Declined',
        cls: 'border-[#C45D3E]/35 bg-[#FBECE7] text-[#A84A2E] dark:bg-[#311B16] dark:text-[#F29B8E]',
      };
    case 'WITHDRAWN':
      return {
        label: 'Withdrawn',
        cls: 'border-[#D8CFC0] bg-[#EFEAE0] text-[#5E584F] dark:bg-[#24211D] dark:text-[#ACA396]',
      };
  }
}

export function ResignationPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [requestedDate, setRequestedDate] = useState(defaultExitDate);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const { data: myResignations = [], isLoading } = useQuery({
    queryKey: ['my-resignations'],
    queryFn: fetchMyResignations,
  });

  const activeRequest: ResignationRecord | undefined = myResignations.find(
    (r) => r.status === 'PENDING_MANAGER' || r.status === 'PENDING_HR',
  );

  const submitMut = useMutation({
    mutationFn: () => submitResignation({ requestedLastWorkingDate: requestedDate, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-resignations'] });
      queryClient.invalidateQueries({ queryKey: ['resignation-queue'] });
      setReason('');
      setConfirmed(false);
      notify('Resignation submitted for Manager and HR review.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const withdrawMut = useMutation({
    mutationFn: (id: string) => withdrawResignation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-resignations'] });
      queryClient.invalidateQueries({ queryKey: ['resignation-queue'] });
      notify('Resignation request withdrawn.', 'info');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!confirmed) return;
    submitMut.mutate();
  }

  return (
    <div className="space-y-7">
      <header className="border-b border-[#E5DEC9] pb-5 dark:border-[#2A2621]">
        <div className="font-mono text-[11px] uppercase tracking-widest text-[#8B8275]">
          Self-Service Separation
        </div>
        <h1 className="mt-0.5 font-editorial text-3xl font-semibold tracking-tight text-[#1A1815] dark:text-[#F4EFE6]">
          Resignation &amp; Exit Status
        </h1>
        <p className="mt-1 text-sm text-[#665F55] dark:text-[#9A9184]">
          Resignations follow a 2-stage review: first your Reporting Manager, then HR for final approval.
        </p>
      </header>

      {isLoading ? (
        <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-10 text-center text-sm text-[#7A7267] dark:border-[#2E2A24] dark:bg-[#1B1916]">
          Loading resignation status…
        </div>
      ) : activeRequest ? (
        /* Live 2-Step Approval Tracker */
        <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 sm:p-8 dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9DC] pb-5 dark:border-[#28241F]">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold uppercase ${
                  statusPill(activeRequest.status).cls
                }`}
              >
                {statusPill(activeRequest.status).label}
              </span>
              <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                Active Resignation Request
              </h2>
              <p className="mt-1 font-mono text-xs text-[#7A7267]">
                Requested Last Working Day: <strong>{activeRequest.requestedLastWorkingDate}</strong>
                {activeRequest.reportingManagerName && (
                  <> · Manager: {activeRequest.reportingManagerName}</>
                )}
              </p>
            </div>

            <button
              type="button"
              disabled={withdrawMut.isPending}
              onClick={() => withdrawMut.mutate(activeRequest.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C45D3E]/40 px-4 py-2 text-xs font-semibold text-[#C45D3E] transition hover:bg-[#C45D3E] hover:text-white disabled:opacity-60"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {withdrawMut.isPending ? 'Withdrawing…' : 'Withdraw Request'}
            </button>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {/* Step 1: Submitted */}
            <div className="rounded-2xl border border-[#1B4D3E]/25 bg-[#E7F0EC]/60 p-4 dark:border-[#4E9F80]/30 dark:bg-[#1E3B30]/40">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-[#1B4D3E] dark:text-[#8CE0B8]">
                <CheckCircle2 className="h-4 w-4" />
                Step 1 · Submitted
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#2D2924] dark:text-[#E6DFD3]">
                {activeRequest.reason}
              </p>
            </div>

            {/* Step 2: Manager Review */}
            <div
              className={`rounded-2xl border p-4 ${
                activeRequest.status === 'PENDING_HR'
                  ? 'border-[#1B4D3E]/25 bg-[#E7F0EC]/60 dark:border-[#4E9F80]/30 dark:bg-[#1E3B30]/40'
                  : 'border-[#C99738]/40 bg-[#FBF4E4]/70 dark:border-[#C99738]/35 dark:bg-[#2F2513]/40'
              }`}
            >
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-[#1A1815] dark:text-[#F4EFE6]">
                {activeRequest.status === 'PENDING_HR' ? (
                  <CheckCircle2 className="h-4 w-4 text-[#1B4D3E] dark:text-[#8CE0B8]" />
                ) : (
                  <Clock className="h-4 w-4 text-[#C99738]" />
                )}
                Step 2 · Manager Review
              </div>
              <p className="mt-2 text-xs text-[#5E584F] dark:text-[#CFC6B8]">
                {activeRequest.managerReviewerName
                  ? `Approved by ${activeRequest.managerReviewerName}${
                      activeRequest.managerComment ? ` — "${activeRequest.managerComment}"` : ''
                    }`
                  : activeRequest.status === 'PENDING_HR'
                    ? 'Auto-forwarded to HR (no reporting manager assigned).'
                    : `Pending review by ${activeRequest.reportingManagerName || 'your Manager'}.`}
              </p>
            </div>

            {/* Step 3: HR Final Call */}
            <div
              className={`rounded-2xl border p-4 ${
                activeRequest.status === 'PENDING_HR'
                  ? 'border-[#C99738]/40 bg-[#FBF4E4]/70 dark:border-[#C99738]/35 dark:bg-[#2F2513]/40'
                  : 'border-[#E5DEC9] bg-[#F7F4EE] dark:border-[#2E2A24] dark:bg-[#151311]'
              }`}
            >
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-[#1A1815] dark:text-[#F4EFE6]">
                <Clock className="h-4 w-4 text-[#8B8275]" />
                Step 3 · HR Final Call
              </div>
              <p className="mt-2 text-xs text-[#5E584F] dark:text-[#ACA396]">
                {activeRequest.status === 'PENDING_HR'
                  ? 'Currently with HR for final approval and offboarding.'
                  : 'Waiting for Manager approval first.'}
              </p>
            </div>
          </div>
        </section>
      ) : (
        /* Submit Resignation Form */
        <section className="max-w-2xl rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 sm:p-8 dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#C45D3E]/30 bg-[#FBECE7]/70 p-4 text-xs text-[#8C3B23] dark:border-[#C45D3E]/35 dark:bg-[#311B16]/70 dark:text-[#F29B8E]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D3E]" />
            <div>
              <strong>Important:</strong> Once your Manager approves and HR gives final approval, your
              account will be marked <strong>RESIGNED</strong> and your workspace login will be
              deactivated immediately.
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-wider text-[#5E584F] dark:text-[#ACA396]">
                Requested Last Working Day
              </label>
              <input
                type="date"
                required
                value={requestedDate}
                onChange={(e) => setRequestedDate(e.target.value)}
                className="w-full max-w-xs rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3.5 py-2.5 font-mono text-sm text-[#1A1815] focus:border-[#1B4D3E] focus:outline-none dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6]"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-wider text-[#5E584F] dark:text-[#ACA396]">
                Reason for Resignation
              </label>
              <textarea
                required
                rows={4}
                maxLength={1000}
                placeholder="Share your reason and any handover notes for your manager and HR…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#1A1815] focus:border-[#1B4D3E] focus:outline-none dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#464038] dark:text-[#CFC6B8]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-[#C7BFA9]"
              />
              <span>
                I confirm that I want to formally submit my resignation for review by my Reporting
                Manager and HR.
              </span>
            </label>

            <button
              type="submit"
              disabled={!confirmed || submitMut.isPending}
              className="inline-flex items-center gap-2 rounded-full bg-[#C45D3E] px-6 py-2.5 text-sm font-semibold text-[#FDFCF9] shadow-xs transition hover:bg-[#A84A2E] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitMut.isPending ? 'Submitting…' : 'Submit Resignation'}
            </button>
          </form>
        </section>
      )}

      {/* Past Resignation History */}
      {myResignations.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <div className="border-b border-[#EFE9DC] px-6 py-4 dark:border-[#28241F]">
            <h2 className="font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
              Submission History
            </h2>
          </div>
          <div className="divide-y divide-[#EFE9DC] dark:divide-[#28241F]">
            {myResignations.map((r) => {
              const pill = statusPill(r.status);
              return (
                <div key={r.id} className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${pill.cls}`}
                      >
                        {pill.label}
                      </span>
                      <span className="font-mono text-xs text-[#7A7267]">
                        Requested LWD: {r.requestedLastWorkingDate}
                        {r.finalLastWorkingDate && ` · Final LWD: ${r.finalLastWorkingDate}`}
                      </span>
                    </div>
                    <p className="text-sm text-[#2D2924] dark:text-[#E6DFD3]">{r.reason}</p>
                    {r.managerComment && (
                      <p className="text-xs text-[#7A7267]">
                        Manager ({r.managerReviewerName}): &ldquo;{r.managerComment}&rdquo;
                      </p>
                    )}
                    {r.hrComment && (
                      <p className="text-xs text-[#7A7267]">
                        HR ({r.hrReviewerName}): &ldquo;{r.hrComment}&rdquo;
                      </p>
                    )}
                  </div>
                  {r.status === 'REJECTED' && <XCircle className="h-4 w-4 text-[#C45D3E]" />}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
