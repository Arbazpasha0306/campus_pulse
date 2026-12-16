import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, Send, Trash2 } from 'lucide-react';
import { departmentsApi, notificationsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import { getErrorMessage, timeAgo } from '../utils/format';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'announcement', label: 'Announcements' },
  { id: 'event', label: 'Events' },
  { id: 'system', label: 'System' },
];

export default function NotificationsPage() {
  const { setUnreadNotifications, isStaff } = useAuth();
  const toast = useToast();

  const [notifications, setNotifications] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    type: 'system',
    priority: 'normal',
    target_role: '',
    department_id: '',
  });
  const [sending, setSending] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (activeTab === 'unread') params.unread_only = '1';
      else if (activeTab !== 'all') params.type = activeTab;

      const res = await notificationsApi.list(params);
      setNotifications(res.data?.notifications || []);
      setUnreadNotifications(res.meta?.unreadCount ?? 0);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isStaff) {
      departmentsApi
        .list()
        .then((res) => setDepartments(res.departments || []))
        .catch(() => {});
    }
  }, [isStaff]);

  useEffect(() => {
    fetchNotifications();
  }, [activeTab]);

  const handleMarkRead = async (id) => {
    try {
      await notificationsApi.markRead(id);
      await fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark as read'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      toast.success('All notifications marked as read');
      await fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update notifications'));
    }
  };

  const handleDelete = async (id) => {
    try {
      await notificationsApi.remove(id);
      await fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete notification'));
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await notificationsApi.broadcast({
        ...broadcastForm,
        target_role: broadcastForm.target_role || null,
        department_id: broadcastForm.department_id || null,
      });
      toast.success(`Notification dispatched to ${res.sentCount} user(s)`);
      setBroadcastOpen(false);
      setBroadcastForm({
        title: '',
        message: '',
        type: 'system',
        priority: 'normal',
        target_role: '',
        department_id: '',
      });
      await fetchNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send broadcast'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Notification Inbox</h1>
          <p className="text-sm text-slate-600">
            Stay up to date with department alerts, event confirmations, and system updates.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-emerald-600" />
            Mark All Read
          </button>
          {isStaff && (
            <button
              type="button"
              onClick={() => setBroadcastOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Send className="h-4 w-4" />
              Broadcast Alert
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notification List */}
      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="No notifications match the selected view."
        />
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                item.is_read === 0 ? 'bg-indigo-50/40' : 'bg-white'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.is_read === 0 && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600" aria-label="Unread" />
                  )}
                  <Badge variant={item.priority}>{item.priority}</Badge>
                  <Badge>{item.type}</Badge>
                  <span className="text-xs text-slate-400">{timeAgo(item.created_at)}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.message}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {item.is_read === 0 && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Broadcast Modal */}
      <Modal
        isOpen={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        title="Broadcast Notification"
      >
        <form onSubmit={handleBroadcast} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Title</label>
            <input
              type="text"
              required
              value={broadcastForm.title}
              onChange={(e) => setBroadcastForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Library Closing Early Today"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Priority</label>
              <select
                value={broadcastForm.priority}
                onChange={(e) => setBroadcastForm((p) => ({ ...p, priority: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Target Role</label>
              <select
                value={broadcastForm.target_role}
                onChange={(e) => setBroadcastForm((p) => ({ ...p, target_role: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Roles</option>
                <option value="student">Students Only</option>
                <option value="faculty">Faculty Only</option>
                <option value="admin">Admins Only</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Target Department
            </label>
            <select
              value={broadcastForm.department_id}
              onChange={(e) => setBroadcastForm((p) => ({ ...p, department_id: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Message</label>
            <textarea
              required
              rows={4}
              value={broadcastForm.message}
              onChange={(e) => setBroadcastForm((p) => ({ ...p, message: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBroadcastOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Send Broadcast'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
