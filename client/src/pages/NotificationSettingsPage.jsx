import { useEffect, useState } from 'react';
import { BellRing, Lock, Moon, Save, Send, Smartphone } from 'lucide-react';
import { notificationService } from '../services/notificationService';
import { emitNotificationsUpdated } from '../hooks/useNotifications';
import { useToast } from '../context/ToastContext';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/PageHeader';
import StatusPill from '../components/StatusPill';
import { getErrorMessage } from '../utils/format';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function NotificationSettingsPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  const [prefs, setPrefs] = useState({
    club_alerts_enabled: true,
    event_alerts_enabled: true,
    placement_alerts_enabled: true,
    timetable_alerts_enabled: true,
    push_enabled: true,
    email_enabled: true,
    quiet_hours_enabled: false,
    quiet_hours_start: '22:00',
    quiet_hours_end: '07:00',
    timezone: 'Asia/Kolkata',
  });

  const [vapidInfo, setVapidInfo] = useState({ configured: false, publicKey: null });
  const [permission, setPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    Promise.all([
      notificationService.getPreferences(),
      notificationService.getVapidPublicKey(),
    ])
      .then(async ([prefRes, vapidRes]) => {
        if (prefRes?.preferences) {
          setPrefs(prefRes.preferences);
        }
        setVapidInfo(vapidRes || { configured: false, publicKey: null });

        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const reg = await navigator.serviceWorker.getRegistration('/sw.js');
          const sub = reg ? await reg.pushManager.getSubscription() : null;
          setIsSubscribed(Boolean(sub));
        }
      })
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load notification settings')))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await notificationService.updatePreferences(prefs);
      if (res?.preferences) setPrefs(res.preferences);
      toast.success('Notification preferences saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save preferences'));
    } finally {
      setSaving(false);
    }
  };

  const handleEnablePush = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      toast.error('Browser push notifications are not supported in this browser');
      return;
    }

    setPushLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        toast.error('Browser notification permission was denied');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      if (!vapidInfo.configured || !vapidInfo.publicKey) {
        toast.info('Service Worker registered; VAPID keys are not configured in dev.');
        return;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidInfo.publicKey),
      });
      await notificationService.pushSubscribe(subscription.toJSON());
      setIsSubscribed(true);
      toast.success('Browser push notifications enabled');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to enable browser push'));
    } finally {
      setPushLoading(false);
    }
  };

  const handleDisablePush = async () => {
    setPushLoading(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await notificationService.pushUnsubscribe(sub.endpoint);
        await sub.unsubscribe();
      }
      setIsSubscribed(false);
      toast.info('Browser push subscription removed');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to disable browser push'));
    } finally {
      setPushLoading(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      await notificationService.sendTest();
      emitNotificationsUpdated();
      toast.success('Test notification delivered! Check the bell icon.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send test notification'));
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading notification settings..." />;
  }

  const pushStatePill = (() => {
    if (permission === 'unsupported') return <StatusPill status="offline" label="Unsupported" />;
    if (permission === 'denied') return <StatusPill status="offline" label="Blocked by Browser" />;
    if (!vapidInfo.configured) return <StatusPill status="degraded" label="VAPID Not Configured in Dev" />;
    if (isSubscribed && permission === 'granted') return <StatusPill status="healthy" label="Enabled" />;
    return <StatusPill status="checking" label="Not Enabled" />;
  })();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Preferences"
        subtitle="Control which campus alerts you receive, configure Quiet Hours, and manage Web Push."
        actions={
          <Button variant="secondary" size="sm" onClick={handleSendTest} disabled={testing}>
            <Send className="h-3.5 w-3.5" />
            {testing ? 'Sending...' : 'Send Test Notification'}
          </Button>
        }
      />

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-2">
        {/* 1. Alert Categories */}
        <Card padding="p-6">
          <CardHeader
            title="Alert Categories"
            subtitle="Customize non-mandatory campus notification channels"
            action={<BellRing className="h-5 w-5 text-blue-600" />}
          />

          <div className="space-y-4">
            {/* Locked Mandatory Row */}
            <div className="flex items-start justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Mandatory Academic &amp; Urgent Alerts
                  </span>
                  <Badge variant="primary">Always On</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Exam circulars, emergency alerts, and mandatory department notices cannot be muted
                  and bypass Quiet Hours for safety and academic compliance.
                </p>
              </div>
              <Lock className="mt-1 h-4 w-4 shrink-0 text-blue-600" />
            </div>

            {[
              {
                key: 'club_alerts_enabled',
                label: 'Clubs & General Announcements',
                desc: 'Student club recruitments, cultural fests, and campus meetups.',
              },
              {
                key: 'event_alerts_enabled',
                label: 'Campus Events & RSVPs',
                desc: 'New workshops, hackathons, and registration confirmations.',
              },
              {
                key: 'placement_alerts_enabled',
                label: 'Placement Drives & Career Cell',
                desc: 'Recruiter drives, shortlists, and pre-placement briefings.',
              },
              {
                key: 'timetable_alerts_enabled',
                label: 'Timetable & Class Updates',
                desc: 'Room swaps, lab reschedules, and lecture updates.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-blue-200"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) =>
                    setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="h-4.5 w-4.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </label>
            ))}
          </div>
        </Card>

        {/* Right Column: Quiet Hours + Browser Push */}
        <div className="space-y-6">
          <Card padding="p-6">
            <CardHeader
              title="Quiet Hours"
              subtitle="Silence non-mandatory Web Push notifications overnight or during study hours"
              action={<Moon className="h-5 w-5 text-blue-600" />}
            />

            <div className="space-y-4">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Enable Quiet Hours</p>
                  <p className="text-xs text-slate-500">
                    In-app notifications are still saved silently; urgent mandatory alerts bypass.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs.quiet_hours_enabled)}
                  onChange={(e) =>
                    setPrefs((prev) => ({ ...prev, quiet_hours_enabled: e.target.checked }))
                  }
                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Start Time (24h)
                  </label>
                  <input
                    type="time"
                    value={prefs.quiet_hours_start}
                    onChange={(e) =>
                      setPrefs((prev) => ({ ...prev, quiet_hours_start: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    End Time (24h)
                  </label>
                  <input
                    type="time"
                    value={prefs.quiet_hours_end}
                    onChange={(e) =>
                      setPrefs((prev) => ({ ...prev, quiet_hours_end: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Timezone
                </label>
                <select
                  value={prefs.timezone}
                  onChange={(e) => setPrefs((prev) => ({ ...prev, timezone: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York (EST/EDT)</option>
                  <option value="Europe/London">Europe/London (GMT/BST)</option>
                </select>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary" size="sm" disabled={saving}>
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Preferences'}
                </Button>
              </div>
            </div>
          </Card>

          {/* 3. Browser Push Notifications */}
          <Card padding="p-6">
            <CardHeader
              title="Browser Push Notifications"
              subtitle="Delivered via Service Worker (/sw.js) even when tab is closed"
              action={pushStatePill}
            />

            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  {vapidInfo.configured ? (
                    <p>
                      VAPID Web Push keys are configured on the Cloudflare Worker. Enable browser
                      push to subscribe this device.
                    </p>
                  ) : (
                    <p>
                      VAPID keys are not configured in this local environment, so external Web Push
                      sending is safely skipped while in-app notifications and test alerts work
                      normally.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isSubscribed ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleDisablePush}
                    disabled={pushLoading}
                  >
                    Disable Browser Push
                  </Button>
                ) : (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={handleEnablePush}
                    disabled={pushLoading || permission === 'denied' || permission === 'unsupported'}
                  >
                    {pushLoading ? 'Enabling...' : 'Enable Browser Push'}
                  </Button>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleSendTest}
                  disabled={testing}
                >
                  <Send className="h-3.5 w-3.5" />
                  {testing ? 'Sending...' : 'Send Test Notification'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
