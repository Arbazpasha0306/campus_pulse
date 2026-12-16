import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Briefcase,
  CalendarDays,
  Clock,
  LogIn,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { dashboardService } from '../services/dashboardService';
import { announcementService } from '../services/announcementService';
import { useToast } from '../context/ToastContext';
import AnnouncementCard from '../components/announcements/AnnouncementCard';
import AnnouncementDetailModal from '../components/announcements/AnnouncementDetailModal';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/PageHeader';
import StatusPill from '../components/StatusPill';
import { formatDateTime, getErrorMessage } from '../utils/format';

export default function DashboardPage() {
  const { health, refreshHealth } = useOutletContext();
  const { user, isAuthenticated, isStaff, isSuperAdmin } = useAuth();
  const toast = useToast();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState(null);

  const loadSummary = useCallback(async () => {
    if (!isAuthenticated) {
      setSummary(null);
      return;
    }
    setLoading(true);
    try {
      const data = await dashboardService.getSummary();
      setSummary(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load dashboard summary'));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleMarkNoticeRead = async (notice) => {
    if (!notice || notice.isRead) return;
    setSummary((prev) => {
      if (!prev) return prev;
      const nextTop = (prev.topAnnouncements || []).map((item) =>
        item.id === notice.id ? { ...item, isRead: true } : item
      );
      return {
        ...prev,
        unreadMandatoryCount:
          notice.channel === 'mandatory'
            ? Math.max(0, (prev.unreadMandatoryCount || 0) - 1)
            : prev.unreadMandatoryCount,
        topAnnouncements: nextTop,
      };
    });
    try {
      await announcementService.markAsRead(notice.id);
    } catch {
      // Ignore silent failure
    }
  };

  const kpiCards = [
    {
      label: 'Unread Mandatory Notices',
      value: isAuthenticated ? (summary?.unreadMandatoryCount ?? 0) : '—',
      sub: isAuthenticated
        ? `${summary?.totalAnnouncementsToday ?? 0} published today`
        : 'Sign in for targeted count',
      to: '/announcements',
      icon: Megaphone,
      accent: 'text-blue-600 bg-blue-50',
    },
    {
      label: "Today's Classes",
      value: isAuthenticated ? (summary?.todayClassesCount ?? 0) : '—',
      sub: user?.department_code
        ? `${user.department_code}${user.semester ? ` • Sem ${user.semester}` : ''}`
        : 'Department timetable',
      to: '/timetable',
      icon: Clock,
      accent: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Upcoming Events',
      value: isAuthenticated ? (summary?.upcomingEventsCount ?? 0) : '—',
      sub: 'Open for campus RSVP',
      to: '/events',
      icon: CalendarDays,
      accent: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Eligible Placement Drives',
      value: isAuthenticated ? (summary?.eligiblePlacementsCount ?? 0) : '—',
      sub:
        user?.cgpa != null
          ? `Matched to CGPA ${user.cgpa}`
          : 'Open campus recruitment',
      to: '/placements',
      icon: Briefcase,
      accent: 'text-emerald-600 bg-emerald-50',
    },
  ];

  const shortcutItems = [
    ...(isStaff
      ? [
          {
            title: 'Post Campus Announcement',
            desc:
              user?.role === 'club_lead'
                ? 'Publish to Clubs & General'
                : 'Publish mandatory or targeted notice',
            to: '/announcements',
            icon: Plus,
            primary: true,
          },
        ]
      : []),
    {
      title: 'Browse Timetable',
      desc: 'Check class slots & lecture rooms',
      to: '/timetable',
      icon: Clock,
    },
    {
      title: 'Placement Drives',
      desc: 'Review eligibility & deadlines',
      to: '/placements',
      icon: Briefcase,
    },
    {
      title: 'AI Document Assistant',
      desc: 'Search syllabi & circulars',
      to: '/assistant',
      icon: Bot,
    },
    {
      title: 'Profile & Academic Info',
      desc: 'Update department, semester & CGPA',
      to: isAuthenticated ? '/profile' : '/login',
      icon: UserCircle,
    },
    ...(isSuperAdmin
      ? [
          {
            title: 'Admin Studio',
            desc: 'Manage users, roles & audit logs',
            to: '/admin',
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isAuthenticated
            ? `Welcome back, ${user?.full_name?.split(' ')[0]}`
            : 'CampusPulse Overview'
        }
        subtitle={
          isAuthenticated
            ? 'Your personalized academic notices, events, classes, and placement updates.'
            : 'Sign in to see department-targeted notices, unread mandatory alerts, and personalized KPIs.'
        }
        badge={
          isAuthenticated ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={user?.role}>{user?.role}</Badge>
              {user?.department_code && (
                <Badge variant="primary">
                  {user.department_code}
                  {user.semester ? ` • Sem ${user.semester}` : ''}
                </Badge>
              )}
            </div>
          ) : (
            <StatusPill status={health?.state || 'checking'} label="Guest View" />
          )
        }
        actions={
          isAuthenticated ? (
            <Button variant="secondary" size="sm" onClick={loadSummary}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          ) : (
            <Link to="/login">
              <Button variant="primary" size="sm">
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Button>
            </Link>
          )
        }
      />

      {/* 4 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} to={kpi.to} className="block">
              <Card className="h-full transition hover:border-blue-300">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-3 font-display text-3xl font-bold text-slate-900">
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Two-Column Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Priority Campus Updates */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Priority Campus Updates
            </h2>
            <Link
              to="/announcements"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Open Announcements
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!isAuthenticated ? (
            <EmptyState
              icon={Megaphone}
              title="Sign in to load your targeted feed"
              description="Once signed in, Priority Campus Updates automatically filters pinned circulars and announcements relevant to your department and semester."
              action={
                <Link to="/login">
                  <Button variant="primary" size="sm">
                    <LogIn className="h-4 w-4" />
                    Sign In (Demo Accounts Available)
                  </Button>
                </Link>
              }
            />
          ) : loading ? (
            <LoadingSpinner label="Loading priority updates..." />
          ) : !summary?.topAnnouncements?.length ? (
            <EmptyState
              icon={Megaphone}
              title="No priority notices yet"
              description="Check the Announcements board for campus-wide and club updates."
            />
          ) : (
            <div className="space-y-3">
              {summary.topAnnouncements.map((item) => (
                <AnnouncementCard
                  key={item.id}
                  item={item}
                  onOpen={setSelectedNotice}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right: Quick Actions & Module Shortcuts */}
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Quick Actions & Shortcuts
          </h2>

          <Card padding="p-4">
            <div className="space-y-2.5">
              {shortcutItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.title}
                    to={item.to}
                    className={`flex items-center justify-between rounded-xl border p-3 transition ${
                      item.primary
                        ? 'border-blue-200 bg-blue-50/60 hover:border-blue-300 hover:bg-blue-50'
                        : 'border-slate-200 bg-slate-50/70 hover:border-blue-200 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          item.primary
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-blue-600 border border-slate-200'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500">{item.desc}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </Link>
                );
              })}
            </div>
          </Card>

          {/* Compact System Health Status Strip */}
          <Card padding="p-4">
            <CardHeader
              title="Platform Status"
              subtitle="Cloudflare Worker & D1"
              action={
                <StatusPill
                  status={health?.state || 'checking'}
                  label={
                    health?.state === 'healthy'
                      ? `${health.data?.latencyMs ?? '—'} ms`
                      : health?.state || 'checking'
                  }
                />
              }
              className="mb-2"
            />
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                D1: <strong className="text-slate-700">{health?.data?.database || 'checking'}</strong> &bull; R2:{' '}
                <strong className="text-slate-700">{health?.data?.storage || 'checking'}</strong>
              </span>
              <button
                type="button"
                onClick={refreshHealth}
                className="font-semibold text-blue-600 hover:underline"
              >
                Re-check
              </button>
            </div>
            {health?.data?.timestamp && (
              <p className="mt-1 text-[11px] text-slate-400">
                Checked {formatDateTime(health.data.timestamp)}
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Notice Reader Modal */}
      <AnnouncementDetailModal
        announcement={selectedNotice}
        onClose={() => setSelectedNotice(null)}
        onMarkRead={handleMarkNoticeRead}
        canManage={false}
      />
    </div>
  );
}
