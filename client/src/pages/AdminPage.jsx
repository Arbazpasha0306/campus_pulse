import { useMemo, useState } from 'react';
import { BarChart3, History, ShieldCheck, Users, Wand2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAdminAnalytics } from '../hooks/useAdminAnalytics';
import PageHeader from '../components/PageHeader';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import SmartQuickPostPanel from '../components/admin/SmartQuickPostPanel';
import AnalyticsCharts from '../components/admin/AnalyticsCharts';
import AuditLogTable from '../components/admin/AuditLogTable';
import UserManagementTab from '../components/admin/UserManagementTab';

export default function AdminPage() {
  const { user, hasRole } = useAuth();
  const canAnalytics = hasRole('faculty', 'placement_officer', 'super_admin');
  const isSuperAdmin = user?.role === 'super_admin';

  const {
    days,
    setDays,
    analytics,
    auditLogs,
    auditActionFilter,
    setAuditActionFilter,
    users,
    userSearch,
    setUserSearch,
    userRoleFilter,
    setUserRoleFilter,
    departments,
    loadingAnalytics,
    loadingLogs,
    loadingUsers,
    error,
    refreshAnalytics,
    refreshAuditLogs,
    refreshUsers,
  } = useAdminAnalytics();

  const tabs = useMemo(() => {
    const list = [{ key: 'quickpost', label: 'Smart Quick-Post', icon: Wand2 }];
    if (canAnalytics) {
      list.push({ key: 'analytics', label: 'Analytics Overview', icon: BarChart3 });
      list.push({ key: 'audit', label: 'Audit Logs', icon: History });
    }
    if (isSuperAdmin) {
      list.push({ key: 'users', label: 'Users & Roles', icon: Users });
    }
    return list;
  }, [canAnalytics, isSuperAdmin]);

  const [activeTab, setActiveTab] = useState('quickpost');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Studio & Smart Quick-Post"
        subtitle="Turn raw circulars into structured announcements, events, or placement drives and inspect live campus analytics."
        badge={
          <Badge variant={user?.role}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {(user?.role || 'staff').replace(/_/g, ' ')}
          </Badge>
        }
      />

      {/* Role-Tailored Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'quickpost' && (
        <SmartQuickPostPanel
          user={user}
          departments={departments}
          onPublished={() => {
            refreshAnalytics();
            refreshAuditLogs();
          }}
        />
      )}

      {activeTab === 'analytics' && canAnalytics && (
        error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
            {error}
          </div>
        ) : loadingAnalytics && !analytics ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner label="Aggregating campus analytics..." />
          </div>
        ) : (
          <AnalyticsCharts
            analytics={analytics}
            days={days}
            onDaysChange={setDays}
          />
        )
      )}

      {activeTab === 'audit' && canAnalytics && (
        <AuditLogTable
          logs={auditLogs}
          loading={loadingLogs}
          actionFilter={auditActionFilter}
          onActionFilterChange={setAuditActionFilter}
        />
      )}

      {activeTab === 'users' && isSuperAdmin && (
        <UserManagementTab
          currentUser={user}
          users={users}
          departments={departments}
          loading={loadingUsers}
          search={userSearch}
          onSearchChange={setUserSearch}
          roleFilter={userRoleFilter}
          onRoleFilterChange={setUserRoleFilter}
          onRefresh={() => {
            refreshUsers();
            refreshAuditLogs();
          }}
        />
      )}
    </div>
  );
}
