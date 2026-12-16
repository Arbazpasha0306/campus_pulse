import { QRCodeSVG } from 'qrcode.react';
import { CalendarDays, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import Badge from '../Badge';
import Button from '../Button';
import Modal from '../Modal';
import { formatDateTime } from '../../utils/format';

export default function QrPassModal({ isOpen, onClose, event, registration, user }) {
  if (!isOpen || !event || !registration) return null;

  const isAttended = registration.status === 'attended';
  const qrValue = registration.qrToken || registration.passCode || registration.id;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="CampusPulse Entry Pass" maxWidth="max-w-md">
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
          <div className="mb-3 flex items-center justify-center gap-2">
            <Badge variant={isAttended ? 'published' : 'primary'}>
              {isAttended ? 'Checked In' : 'Confirmed Seat'}
            </Badge>
            <Badge>{event.category}</Badge>
          </div>

          <h3 className="font-display text-lg font-bold text-slate-900">{event.title}</h3>
          <div className="mt-2 space-y-1 text-xs text-slate-600">
            <p className="flex items-center justify-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
              {formatDateTime(event.start_time)}
            </p>
            <p className="flex items-center justify-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              {event.venue || event.location}
            </p>
          </div>

          {/* Scannable Signed QR Code */}
          <div className="mx-auto my-5 inline-flex rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <QRCodeSVG value={qrValue} size={184} level="M" includeMargin />
          </div>

          {/* Fallback Pass Code */}
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Fallback Pass Code
            </p>
            <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-widest text-slate-900">
              {registration.passCode || '—'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
          <div>
            <p className="font-bold text-slate-900">{user?.full_name}</p>
            <p className="text-slate-500">
              {user?.department_code || 'Campus Member'}
              {user?.semester ? ` • Sem ${user.semester}` : ''}
            </p>
          </div>
          {isAttended ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold text-blue-600">
              <ShieldCheck className="h-4 w-4" />
              HMAC Signed
            </span>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            Print Pass
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
