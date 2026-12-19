import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Menu, Plus, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { buttonStyles } from '../ui/Button';
import { Avatar } from '../ui/Avatar';

const SECTION_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  projects: 'Projects',
  issues: 'Issues',
  board: 'Board',
  sprints: 'Sprints',
  team: 'Team',
  activity: 'Activity',
  analytics: 'Analytics',
};

export function Topbar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlSearch = location.pathname === '/issues' ? searchParams.get('search') ?? '' : '';
  const [query, setQuery] = useState(urlSearch);

  useEffect(() => {
    setQuery(urlSearch);
  }, [urlSearch]);

  const segment = location.pathname.split('/').filter(Boolean)[0] ?? 'dashboard';
  const sectionTitle = SECTION_TITLES[segment] ?? 'Workspace';

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/issues?search=${encodeURIComponent(trimmed)}` : '/issues');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-canvas/70 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <button type="button" onClick={onOpenSidebar} className="icon-button lg:hidden" aria-label="Open navigation">
        <Menu className="h-4 w-4" />
      </button>

      <div className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
        <span className="text-slate-500">Workspace</span>
        <ChevronRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
        <span className="truncate font-medium text-slate-200">{sectionTitle}</span>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <form onSubmit={handleSearch} className="relative" role="search">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search issues…"
            aria-label="Search issues"
            className="h-9 w-[150px] rounded-xl border border-white/[0.08] bg-white/[0.04] pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:w-[200px] focus:border-electric/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-electric/20 sm:w-56 sm:focus:w-72"
          />
        </form>

        <Link
          to="/issues?new=1"
          className={buttonStyles('primary', 'sm', 'hidden h-9 px-3.5 md:inline-flex')}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New issue
        </Link>

        {user && (
          <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] py-1 pl-1 pr-3">
            <Avatar user={user} size="sm" />
            <div className="hidden leading-tight lg:block">
              <p className="max-w-[120px] truncate text-xs font-medium text-slate-100">{user.full_name}</p>
              <p className="text-[10px] text-slate-500">Signed in</p>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
