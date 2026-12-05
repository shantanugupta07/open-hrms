interface BrandMarkProps {
  className?: string;
}

/**
 * Custom geometric Atelier monogram for OpenOrg —
 * two interlocking architectural arches representing people & organization.
 */
export function BrandMark({ className = 'h-9 w-9' }: BrandMarkProps) {
  return (
    <div
      className={`${className} shrink-0 flex items-center justify-center rounded-xl bg-[#1B4D3E] text-[#F5F2EB] shadow-sm ring-1 ring-black/10 dark:bg-[#2C6E58] dark:ring-white/10`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-5 w-5"
      >
        <circle cx="12.5" cy="16" r="6.5" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="19.5" cy="16" r="6.5" stroke="#E8B87D" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="2" fill="currentColor" />
      </svg>
    </div>
  );
}
