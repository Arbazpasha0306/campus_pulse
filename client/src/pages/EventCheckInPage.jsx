import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  KeyRound,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { eventService } from '../services/eventService';
import { useToast } from '../context/ToastContext';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/PageHeader';
import { formatDateTime, getErrorMessage } from '../utils/format';

export default function EventCheckInPage() {
  const { id: eventId } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [manualInput, setManualInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [scanResult, setScanResult] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [rosterSearch, setRosterSearch] = useState('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef(null);
  const lastScanRef = useRef({ value: '', at: 0 });

  const loadAttendees = useCallback(async () => {
    try {
      const res = await eventService.listAttendees(eventId);
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load event roster'));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadAttendees();
  }, [loadAttendees]);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, [stopScanner]);

  const performCheckIn = useCallback(
    async ({ qrToken = '', passCode = '' }) => {
      setSubmitting(true);
      try {
        const res = await eventService.checkIn(eventId, {
          qrToken: qrToken || undefined,
          passCode: passCode || undefined,
        });
        setScanResult({
          type: 'success',
          title: `Checked In: ${res.attendee.full_name}`,
          detail: `${res.attendee.department_code || 'Member'} • Pass ${res.attendee.pass_code}`,
          timestamp: res.checkedInAt,
        });
        setManualInput('');
        await loadAttendees();
      } catch (err) {
        const errData = err?.response?.data?.error;
        const already = Boolean(errData?.details?.alreadyCheckedIn);
        setScanResult({
          type: already ? 'warning' : 'error',
          title: already ? 'Already Checked In' : 'Check-In Rejected',
          detail: errData?.message || getErrorMessage(err, 'Invalid pass'),
          timestamp: errData?.details?.checkedInAt || null,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [eventId, loadAttendees]
  );

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const val = manualInput.trim();
    if (!val) return;
    if (val.includes('.')) {
      await performCheckIn({ qrToken: val });
    } else {
      await performCheckIn({ passCode: val.toUpperCase() });
    }
  };

  const startScanner = async () => {
    setCameraError('');
    try {
      const scanner = new Html5Qrcode('cp-qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          const now = Date.now();
          if (
            lastScanRef.current.value === decodedText &&
            now - lastScanRef.current.at < 3000
          ) {
            return;
          }
          lastScanRef.current = { value: decodedText, at: now };
          if (decodedText.includes('.')) {
            await performCheckIn({ qrToken: decodedText });
          } else {
            await performCheckIn({ passCode: decodedText.toUpperCase() });
          }
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err?.message || 'Camera unavailable or permission denied. Use the manual pass code box below.'
      );
      await stopScanner();
    }
  };

  const handleExport = async () => {
    try {
      await eventService.exportCsv(eventId);
      toast.success('Attendees CSV downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export CSV'));
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading check-in desk..." />;
  }

  const summary = data?.summary || {};
  const attendees = (data?.attendees || []).filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (rosterSearch.trim()) {
      const q = rosterSearch.toLowerCase();
      return (
        a.full_name?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        a.pass_code?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Check-In Desk: ${data?.event?.title || 'Event'}`}
        subtitle={`${data?.event?.venue || ''} • ${formatDateTime(data?.event?.start_time)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/events">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Events
              </Button>
            </Link>
            <Button variant="primary" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        }
      />

      {/* Live Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Capacity', value: summary.capacity ?? '∞' },
          { label: 'Registered', value: summary.registered ?? 0 },
          { label: 'Checked In', value: summary.attended ?? 0, highlight: 'text-emerald-600' },
          { label: 'Waitlisted', value: summary.waitlisted ?? 0, highlight: 'text-amber-600' },
          { label: 'Turnout', value: `${summary.turnoutPercent ?? 0}%`, highlight: 'text-blue-600' },
        ].map((stat) => (
          <Card key={stat.label} padding="p-4">
            <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
            <p className={`mt-1 font-display text-2xl font-bold ${stat.highlight || 'text-slate-900'}`}>
              {stat.value}
            </p>
          </Card>
        ))}
      </div>

      {/* Two-Column Check-In Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Scanner & Manual Pass Code */}
        <div className="space-y-4 lg:col-span-5">
          <Card padding="p-5">
            <CardHeader
              title="QR Scanner & Manual Entry"
              subtitle="Scan signed attendee pass or type their 8-char pass code"
              action={
                cameraActive ? (
                  <Button variant="secondary" size="sm" onClick={stopScanner}>
                    <CameraOff className="h-3.5 w-3.5" />
                    Stop Camera
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" onClick={startScanner}>
                    <Camera className="h-3.5 w-3.5" />
                    Start Camera
                  </Button>
                )
              }
            />

            <div
              id="cp-qr-reader"
              className={`overflow-hidden rounded-xl border border-slate-200 bg-slate-950 ${
                cameraActive ? 'min-h-[240px]' : 'hidden'
              }`}
            />

            {cameraError && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {cameraError}
              </div>
            )}

            <form onSubmit={handleManualSubmit} className="mt-3 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Pass Code or Signed QR Token
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="e.g., CP27ROBO or paste QR token"
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 font-mono text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <Button type="submit" variant="accent" size="md" disabled={submitting}>
                  {submitting ? 'Checking...' : 'Check In'}
                </Button>
              </div>
            </form>

            {/* Scan Result Banner */}
            {scanResult && (
              <div
                className={`mt-4 flex items-start gap-3 rounded-xl border p-3.5 ${
                  scanResult.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : scanResult.type === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {scanResult.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : scanResult.type === 'warning' ? (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{scanResult.title}</p>
                  <p className="mt-0.5 text-xs">{scanResult.detail}</p>
                  {scanResult.timestamp && (
                    <p className="mt-1 text-[11px] opacity-80">
                      {formatDateTime(scanResult.timestamp)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Live Attendee Roster */}
        <div className="space-y-4 lg:col-span-7">
          <Card padding="p-5">
            <CardHeader
              title="Live Attendee Roster"
              subtitle="Instant manual check-in and status tracking"
            />

            <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search name, email, or pass code..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="registered">Registered</option>
                <option value="attended">Attended</option>
                <option value="waitlisted">Waitlisted</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Attendee</th>
                    <th className="px-3 py-2.5">Pass Code</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendees.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                        No attendees match this filter.
                      </td>
                    </tr>
                  ) : (
                    attendees.map((att) => (
                      <tr key={att.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-slate-900">{att.full_name}</p>
                          <p className="text-xs text-slate-500">
                            {att.department_code || 'Campus'}
                            {att.semester ? ` • Sem ${att.semester}` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-700">
                          {att.pass_code || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            variant={
                              att.status === 'attended'
                                ? 'published'
                                : att.status === 'waitlisted'
                                ? 'high'
                                : 'primary'
                            }
                          >
                            {att.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {att.status === 'registered' && att.pass_code && (
                            <Button
                              variant="accent"
                              size="sm"
                              disabled={submitting}
                              onClick={() => performCheckIn({ passCode: att.pass_code })}
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Check In
                            </Button>
                          )}
                          {att.status === 'attended' && (
                            <span className="text-[11px] text-emerald-700">
                              {formatDateTime(att.checked_in_at)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
