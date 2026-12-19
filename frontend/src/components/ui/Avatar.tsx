import type { CSSProperties } from 'react';
import { cn, getInitials } from '../../utils/format';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZES: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

interface AvatarUser {
  full_name: string;
  avatar_color: string;
}

interface AvatarProps {
  user: AvatarUser;
  size?: AvatarSize;
  className?: string;
  ring?: boolean;
}

export function Avatar({ user, size = 'md', className, ring = false }: AvatarProps) {
  const style: CSSProperties = {
    backgroundColor: user.avatar_color,
    backgroundImage: `linear-gradient(135deg, ${user.avatar_color} 0%, rgba(7, 11, 20, 0.45) 140%)`,
  };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-wide text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]',
        SIZES[size],
        ring && 'ring-2 ring-panel',
        className,
      )}
      style={style}
      title={user.full_name}
      aria-label={user.full_name}
    >
      {getInitials(user.full_name)}
    </span>
  );
}

interface AvatarGroupProps {
  users: AvatarUser[];
  max?: number;
  size?: AvatarSize;
  className?: string;
}

export function AvatarGroup({ users, max = 4, size = 'sm', className }: AvatarGroupProps) {
  const visible = users.slice(0, max);
  const remaining = users.length - visible.length;
  return (
    <div className={cn('flex items-center', className)}>
      <div className="flex -space-x-2">
        {visible.map((user) => (
          <Avatar key={user.full_name + user.avatar_color} user={user} size={size} ring />
        ))}
      </div>
      {remaining > 0 && (
        <span
          className={cn(
            'ml-2 inline-flex items-center justify-center rounded-full border border-white/10 bg-white/[0.06] px-2 font-medium text-slate-300',
            size === 'xs' ? 'h-6 text-[10px]' : 'h-8 text-[11px]',
          )}
          title={users.slice(max).map((user) => user.full_name).join(', ')}
        >
          +{remaining}
        </span>
      )}
    </div>
  );
}
