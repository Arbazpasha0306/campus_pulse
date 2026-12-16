import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CalendarDays,
  CheckCheck,
  Clock,
  Megaphone,
  Settings,
} from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../hooks/useAuth';
import Badge from '../Badge';
import { timeAgo } from '../../utils/format';

function getNotificationIcon(item) {
  if (item.priority === 'urgent') return AlertTriangle;
  if (item.type === 'event') return CalendarDays;
  if (item.type === 'placement') return Briefcase;
  if (item.type === 'timetable') return Clock;
  if (item.type === 'announcement' || item.type === 'department') return Megaphone;
  return Bell;
}

export default function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const { items, unreadCount, loading, markAsRead, markAllAsRead } = useNotifications({ limit: 8 });
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  if (!isAuthenticated) {
    return (
      <Link
        to="/announcements"
        className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-blue-600"
        aria-label="Notifications"
      >
        <Bell className="h-[18px] w-[18px]" />
      </Link>
    );
  }

  const handleItemClick = async (item) => {
    if (!item.is_read) {
      await markAsRead(item.id);
    }
    setOpen(false);
    navigate(item.link_url || '/notifications');
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-blue-600"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <Badge variant="primary">{unreadCount} unread</Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Loading alerts...</p>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">You&apos;re all caught up</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  New department circulars and alerts will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const Icon = getNotificationIcon(item);
                const isUrgent = item.priority === 'urgent';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      !item.is_read ? 'bg-blue-50/40' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isUrgent
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          {item.channel === 'mandatory' ? 'Mandatory' : item.type}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {timeAgo(item.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-bold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                        {item.body || item.message}
                      </p>
                    </div>

                    {!item.is_read && (
                      <span
                        className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600"
                        aria-label="Unread"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2.5">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              View all inbox
            </Link>
            <Link
              to="/settings/notifications"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <Settings className="h-3.5 w-3.5" />
              Preferences
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
