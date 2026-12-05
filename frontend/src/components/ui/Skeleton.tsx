export function SkeletonBlock({ className = 'h-4 w-full' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-200/75 dark:bg-slate-800 ${className}`}
    />
  );
}

export function SkeletonTableRows({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className="px-4 py-3.5">
              <div className="flex items-center gap-3">
                {c === 0 && (
                  <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800" />
                )}
                <div className="flex-1 space-y-1.5">
                  <SkeletonBlock className={c === 0 ? 'h-3.5 w-32' : 'h-3.5 w-20'} />
                  {c === 0 && <SkeletonBlock className="h-2.5 w-44" />}
                </div>
              </div>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function SkeletonCardGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800" />
            <div className="flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-36" />
              <SkeletonBlock className="h-3 w-24" />
            </div>
          </div>
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <SkeletonBlock className="h-3 w-full" />
            <SkeletonBlock className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
