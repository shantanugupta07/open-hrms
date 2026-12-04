import { useState } from 'react';
import { API_ORIGIN } from '../lib/api';

const PALETTE = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-sky-600',
  'bg-violet-600',
  'bg-teal-600',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getColorClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-2xl',
};

interface AvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}

export function Avatar({ name, avatarUrl, size = 'sm', className = '' }: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = avatarUrl
    ? avatarUrl.startsWith('http') || avatarUrl.startsWith('blob:') || avatarUrl.startsWith('data:')
      ? avatarUrl
      : `${API_ORIGIN}${avatarUrl}`
    : null;

  if (resolvedUrl && !imgError) {
    return (
      <img
        src={resolvedUrl}
        alt={name}
        onError={() => setImgError(true)}
        className={`${SIZES[size]} shrink-0 rounded-full object-cover ring-2 ring-white shadow-xs ${className}`}
      />
    );
  }

  return (
    <div
      className={`${SIZES[size]} ${getColorClass(name)} shrink-0 flex items-center justify-center rounded-full font-semibold text-white ring-2 ring-white shadow-xs ${className}`}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}
