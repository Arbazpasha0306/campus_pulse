import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, Megaphone, Pin, Plus, Search } from 'lucide-react';
import { departmentService } from '../services/departmentService';
import { announcementService } from '../services/announcementService';
import { useAuth } from '../hooks/useAuth';
import { useAnnouncements } from '../hooks/useAnnouncements';
import { useToast } from '../context/ToastContext';
import AnnouncementCard from '../components/announcements/AnnouncementCard';
import AnnouncementComposerModal from '../components/announcements/AnnouncementComposerModal';
import AnnouncementDetailModal from '../components/announcements/AnnouncementDetailModal';
import Badge from '../components/Badge';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/PageHeader';
import { getErrorMessage } from '../utils/format';

export default function AnnouncementsPage() {
  const { user, isAuthenticated, isStaff, isSuperAdmin } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';
  const openNoticeId = searchParams.get('open') || '';

  const {
    announcements,
    meta,
    loading,
    channel,
    setChannel,
    scope,
    setScope,
    departmentId,
    setDepartmentId,
    search,
    setSearch,
    page,
    setPage,
    markAsRead,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
  } = useAnnouncements(urlSearch);

  const [departments, setDepartments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  useEffect(() => {
    departmentService
      .listDepartments()
      .then(setDepartments)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !openNoticeId) return;
    const found = announcements.find((a) => a.id === openNoticeId);
    if (found) {
      setSelected(found);
      return;
    }
    announcementService
      .get(openNoticeId)
      .then((res) => {
        if (res?.announcement) setSelected(res.announcement);
      })
      .catch(() => {});
  }, [isAuthenticated, openNoticeId]);

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Campus Announcements"
          subtitle="Sign in to view department-targeted notices, exam alerts, and club updates."
        />
        <EmptyState
          icon={Lock}
          title="Sign in to access personalized notices"
          description="CampusPulse filters mandatory academic circulars and department updates based on your role, department, and semester."
          action={
            <Link to="/login">
              <Button variant="primary" size="sm">
                Sign In to CampusPulse
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const pinnedItems = announcements.filter((a) => a.is_pinned);
  const regularItems = announcements.filter((a) => !a.is_pinned);

  const handleOpenComposer = () => {
    setEditingItem(null);
    setComposerOpen(true);
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setComposerOpen(true);
  };

  const handleSave = async (payload) => {
    try {
      if (editingItem) {
        const updated = await updateAnnouncement(editingItem.id, payload);
        if (selected?.id === editingItem.id) setSelected(updated);
      } else {
        await createAnnouncement(payload);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to save announcement'));
      throw err;
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this announcement permanently?')) return;
    try {
      await deleteAnnouncement(id);
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete announcement'));
    }
  };

  const handleSearchInput = (value) => {
    setSearch(value);
    if (value.trim()) {
      setSearchParams({ search: value }, { replace: true });
    } else if (searchParams.has('search')) {
      setSearchParams({}, { replace: true });
    }
  };

  const canManageSelected =
    selected && (isSuperAdmin || (isStaff && selected.author_id === user?.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Announcements"
        subtitle="Department-targeted academic circulars, placement briefings, and campus club news."
        badge={
          user?.department_code && (
            <Badge variant="primary">
              {user.department_code}
              {user.semester ? ` • Sem ${user.semester}` : ''}
            </Badge>
          )
        }
        actions={
          isStaff && (
            <Button variant="primary" size="sm" onClick={handleOpenComposer}>
              <Plus className="h-4 w-4" />
              Post Announcement
            </Button>
          )
        }
      />

      {/* Primary Channel Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setChannel('mandatory')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            channel === 'mandatory'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span>Mandatory Academic & Placement</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              channel === 'mandatory'
                ? 'bg-white/20 text-white'
                : 'bg-blue-50 text-blue-700'
            }`}
          >
            {meta.unreadCounts?.mandatory ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setChannel('club')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            channel === 'club'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span>Clubs & General</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              channel === 'club'
                ? 'bg-white/20 text-white'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {meta.unreadCounts?.club ?? 0}
          </span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        {/* Segmented Scope Toggle */}
        <div className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setScope('for_me')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              scope === 'for_me'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            For My Dept & Sem
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              scope === 'all'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Campus
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchInput(e.target.value)}
            placeholder="Search by keyword, title, or summary..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          aria-label="Filter by department"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none lg:w-56"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} — {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* Announcements Feed */}
      {loading ? (
        <LoadingSpinner label="Loading announcements..." />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements match this view"
          description={
            scope === 'for_me'
              ? 'No targeted notices found for your department & semester here. Switch to "All Campus" to view other department notices.'
              : 'Try clearing your search or department filter.'
          }
          action={
            scope === 'for_me' && (
              <Button variant="secondary" size="sm" onClick={() => setScope('all')}>
                View All Campus Notices
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Pinned Notices Highlight Strip */}
          {pinnedItems.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-blue-700">
                <Pin className="h-3.5 w-3.5" />
                Pinned Notices ({pinnedItems.length})
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {pinnedItems.map((item) => (
                  <AnnouncementCard key={item.id} item={item} onOpen={setSelected} />
                ))}
              </div>
            </section>
          )}

          {/* Regular Feed */}
          {regularItems.length > 0 && (
            <section className="space-y-3">
              {regularItems.map((item) => (
                <AnnouncementCard key={item.id} item={item} onOpen={setSelected} />
              ))}
            </section>
          )}

          {/* Pagination */}
          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Page {meta.page} of {meta.totalPages} ({meta.total} notices)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Reader Modal */}
      <AnnouncementDetailModal
        announcement={selected}
        onClose={() => {
          setSelected(null);
          if (searchParams.has('open')) {
            const next = new URLSearchParams(searchParams);
            next.delete('open');
            setSearchParams(next, { replace: true });
          }
        }}
        onMarkRead={markAsRead}
        canManage={Boolean(canManageSelected)}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />

      {/* Composer Modal */}
      <AnnouncementComposerModal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSave={handleSave}
        editingItem={editingItem}
        departments={departments}
        userRole={user?.role}
      />
    </div>
  );
}
