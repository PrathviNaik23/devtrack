import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  ChevronsLeft,
  ChevronsRight,
  CircleDot,
  FolderKanban,
  Gauge,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS, cn } from '../../utils/format';
import { Avatar } from '../ui/Avatar';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
}

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/issues', label: 'Issues', icon: CircleDot },
      { to: '/board', label: 'Board', icon: LayoutGrid },
      { to: '/sprints', label: 'Sprints', icon: Gauge },
    ],
  },
  {
    label: 'Organization',
    items: [
      { to: '/team', label: 'Team', icon: Users },
      { to: '/activity', label: 'Activity', icon: Activity },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
];

export function Sidebar({ collapsed, mobileOpen, onCloseMobile, onToggleCollapse }: SidebarProps) {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-canvas/75 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-white/[0.06] bg-[#080D1A]/95 backdrop-blur-2xl transition-all duration-300',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          collapsed ? 'lg:w-[84px]' : 'lg:w-[268px]',
        )}
        aria-label="Main navigation"
      >
        <div className={cn('flex h-16 items-center gap-2.5 border-b border-white/[0.06] px-4', collapsed && 'lg:justify-center lg:px-2')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 shadow-glow">
            <Layers className="h-[18px] w-[18px] text-white" aria-hidden="true" />
          </div>
          <div className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
            <p className="text-[15px] font-semibold leading-tight tracking-tight text-white">DevTrack</p>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">Engineering OS</p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="icon-button lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={cn('mx-3 mt-4 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3', collapsed && 'lg:mx-2 lg:p-2')}>
          <div className={cn('flex items-center gap-3', collapsed && 'lg:justify-center')}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet/25 bg-violet/15 text-sm font-semibold text-violet-200">
              {user.organization.name.slice(0, 1).toUpperCase()}
            </div>
            <div className={cn('min-w-0', collapsed && 'lg:hidden')}>
              <p className="truncate text-sm font-medium text-slate-100" title={user.organization.name}>
                {user.organization.name}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{ROLE_LABELS[user.role]} workspace</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {SECTIONS.map((section) => (
            <div key={section.label}>
              <p
                className={cn(
                  'mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500',
                  collapsed && 'lg:hidden',
                )}
              >
                {section.label}
              </p>
              {collapsed && <div className="mx-auto mb-2 hidden h-px w-8 bg-white/[0.08] lg:block" aria-hidden="true" />}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onCloseMobile}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition duration-200',
                          isActive
                            ? 'bg-gradient-to-r from-electric/20 via-violet/10 to-transparent text-white shadow-[inset_0_0_0_1px_rgba(79,140,255,0.18)]'
                            : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100',
                          collapsed && 'lg:justify-center lg:px-2',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-electric-400 to-violet-400"
                              aria-hidden="true"
                            />
                          )}
                          <Icon
                            className={cn(
                              'h-[18px] w-[18px] shrink-0 transition',
                              isActive ? 'text-electric-400' : 'text-slate-500 group-hover:text-slate-300',
                            )}
                            aria-hidden="true"
                          />
                          <span className={cn('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.06] p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="mb-2 hidden w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-white/[0.04] hover:text-slate-200 lg:flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronsRight className="mx-auto h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
                Collapse sidebar
              </>
            )}
          </button>
          <div className={cn('flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] p-2.5', collapsed && 'lg:flex-col lg:gap-2 lg:px-1.5')}>
            <Avatar user={user} size="sm" />
            <div className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
              <p className="truncate text-xs font-medium text-slate-100">{user.full_name}</p>
              <p className="truncate text-[11px] text-slate-500">{ROLE_LABELS[user.role]}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="icon-button h-8 w-8 shrink-0"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
