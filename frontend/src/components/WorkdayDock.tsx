import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CheckCircle2, Play, Square } from 'lucide-react';
import { checkIn, checkOut, extractErrorMessage, fetchMyAttendance } from '../lib/api';
import { useToast } from '../context/ToastContext';

function formatCompactElapsed(startIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Persistent "Live Workday Capsule" — always-available shift status &
 * one-click clock-in/out across every page in OpenOrg.
 */
export function WorkdayDock() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data: myAttendance = [] } = useQuery({
    queryKey: ['my-attendance'],
    queryFn: fetchMyAttendance,
    staleTime: 30_000,
  });

  const todayRecord = myAttendance.find((a) => a.workDate === todayIso);
  const isCheckedInActive = Boolean(todayRecord?.checkInAt && !todayRecord?.checkOutAt);

  useEffect(() => {
    if (!isCheckedInActive) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isCheckedInActive]);

  const checkInMut = useMutation({
    mutationFn: () => checkIn(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      notify('Shift started — have a focused day.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const checkOutMut = useMutation({
    mutationFn: () => checkOut(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      notify('Checked out for today. Great work!');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  if (isCheckedInActive && todayRecord?.checkInAt) {
    return (
      <div className="hidden items-center gap-2 rounded-full border border-[#1B4D3E]/25 bg-[#1B4D3E] py-1 pl-3 pr-1.5 text-[#F5F2EB] shadow-xs sm:flex dark:border-[#4E9F80]/30 dark:bg-[#1E4437]">
        <span className="h-2 w-2 rounded-full bg-[#8CE0B8] animate-live-dot" />
        <span className="font-mono text-xs font-semibold tabular-nums tracking-tight">
          {formatCompactElapsed(todayRecord.checkInAt, nowMs)}
        </span>
        <button
          type="button"
          disabled={checkOutMut.isPending}
          onClick={() => checkOutMut.mutate()}
          title="Clock out for today"
          className="inline-flex items-center gap-1 rounded-full bg-[#FDFCF9]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FDFCF9] transition hover:bg-[#C45D3E] disabled:opacity-60"
        >
          <Square className="h-2.5 w-2.5 fill-current" />
          <span>{checkOutMut.isPending ? '…' : 'Out'}</span>
        </button>
      </div>
    );
  }

  if (todayRecord?.checkOutAt) {
    const mins = todayRecord.workMinutes ?? 0;
    return (
      <Link
        to="/attendance-leave"
        title="View today's attendance log"
        className="hidden items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-[#EFEAE0]/70 px-3 py-1.5 text-xs font-medium text-[#464038] transition hover:border-[#1B4D3E]/40 hover:text-[#1B4D3E] sm:inline-flex dark:border-[#2E2A24] dark:bg-[#221F1B] dark:text-[#CFC6B8] dark:hover:text-[#7CC8AA]"
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-[#1B4D3E] dark:text-[#7CC8AA]" />
        <span className="font-mono text-[11px] tabular-nums">
          {Math.floor(mins / 60)}h {mins % 60}m logged
        </span>
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={checkInMut.isPending}
      onClick={() => checkInMut.mutate()}
      title="Start your shift"
      className="hidden items-center gap-1.5 rounded-full border border-[#1B4D3E]/25 bg-[#E7F0EC] px-3 py-1.5 text-xs font-semibold text-[#1B4D3E] transition hover:bg-[#1B4D3E] hover:text-[#FDFCF9] disabled:opacity-60 sm:inline-flex dark:border-[#4E9F80]/30 dark:bg-[#1E3B30] dark:text-[#8CE0B8] dark:hover:bg-[#2C6E58] dark:hover:text-[#F4EFE6]"
    >
      <Play className="h-3 w-3 fill-current" />
      <span>{checkInMut.isPending ? 'Starting…' : 'Clock In'}</span>
    </button>
  );
}
