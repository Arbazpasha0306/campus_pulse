import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutDashboard,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { checkHealth } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import Badge from '../components/Badge';
import NotificationBell from '../components/notifications/NotificationBell';
import OfflineBanner from '../components/pwa/OfflineBanner';
import InstallPwaBanner from '../components/pwa/InstallPwaBanner';

const ALL_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/announcements', label: 'Announcements', shortLabel: 'Notices', icon: Megaphone },
  { to: '/events', label: 'Events', shortLabel: 'Events', icon: CalendarDays },
  { to: '/placements', label: 'Placements', shortLabel: 'Jobs', icon: Briefcase },
  { to: '/timetable', label: 'Timetable', shortLabel: 'Schedule', icon: Clock },
  { to: '/assistant', label: 'AI Assistant', shortLabel: 'AI', icon: Bot },
  {
    to: '/admin',
    label: 'Admin Studio',
    shortLabel: 'Admin',
    icon: ShieldCheck,
    roles: ['faculty', 'club_lead', 'placement_officer', 'super_admin'],
  },
];

export default function DashboardLayout() {
  const { user, isAuthenticated, unreadNotifications, logout, hasRole } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [health, setHealth] = useState({
    state: 'checking',
    data: null,
    error: null,
  });

  const refreshHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, state: prev.data ? prev.state : 'checking' }));
    try {
      const data = await checkHealth();
      setHealth({
        state: data.status === 'healthy' ? 'healthy' : 'degraded',
        data,
        error: null,
      });
    } catch (err) {
      setHealth({
        state: 'offline',
        data: null,
        error: err?.message || 'Unable to reach API',
      });
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    const timer = setInterval(refreshHealth, 30000);
    return () => clearInterval(timer);
  }, [refreshHealth]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = ALL_NAV_ITEMS.filter(
    (item) => !item.roles || (isAuthenticated && hasRole(item.roles))
  );

  const healthDotClass = {
    healthy: 'bg-emerald-500',
    degraded: 'bg-amber-500',
    offline: 'bg-rose-500',
    checking: 'bg-blue-500 animate-pulse',
  }[health.state];

  const healthLabel = {
    healthy: 'API Connected',
    degraded: 'API Degraded',
    offline: 'API Offline',
    checking: 'Checking API',
  }[health.state];

  const renderSidebarLinks = (isCollapsed = false, onNavigate = null) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate || undefined}
            title={isCollapsed ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center ${
                isCollapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
              } rounded-xl py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:flex ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-display block truncate text-base font-bold tracking-tight text-slate-900">
                  CampusPulse
                </span>
                <span className="block truncate text-[11px] font-medium text-slate-500">
                  Smart Campus Hub
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderSidebarLinks(collapsed)}

        <div className="border-t border-slate-200 p-3">
          {!collapsed ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Cloudflare API</span>
                <span className={`h-2.5 w-2.5 rounded-full ${healthDotClass}`} />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {health.data?.database === 'connected'
                  ? `D1 connected • ${health.data.latencyMs}ms`
                  : healthLabel}
              </p>
            </div>
          ) : (
            <div className="flex justify-center py-1" title={healthLabel}>
              <span className={`h-2.5 w-2.5 rounded-full ${healthDotClass}`} />
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Activity className="h-5 w-5" />
                </div>
                <span className="font-display text-base font-bold text-slate-900">
                  CampusPulse
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <InstallPwaBanner />
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = searchQuery.trim();
                navigate(q ? `/announcements?search=${encodeURIComponent(q)}` : '/announcements');
              }}
              className="relative w-full max-w-md"
            >
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notices, events, placements... (Press Enter)"
                aria-label="Global search"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* API Health Indicator Dot */}
            <button
              type="button"
              onClick={refreshHealth}
              title={`Click to re-check backend health (${healthLabel})`}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span className={`h-2.5 w-2.5 rounded-full ${healthDotClass}`} />
              <span className="hidden md:inline">{healthLabel}</span>
            </button>

            {/* Notification Bell */}
            <NotificationBell />

            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <Badge variant={user?.role}>{user?.role}</Badge>
                  <span className="hidden max-w-[140px] truncate sm:inline">
                    {user?.full_name}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          <Outlet context={{ health, refreshHealth, searchQuery }} />
        </main>

        {/* Responsive Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-sm lg:hidden"
        >
          <div
            className={`grid px-1 py-1.5 ${
              navItems.length === 7 ? 'grid-cols-7' : 'grid-cols-6'
            }`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-semibold transition ${
                      isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span className="max-w-[48px] truncate">{item.shortLabel}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
