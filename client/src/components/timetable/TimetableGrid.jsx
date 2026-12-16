import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Edit3,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  User,
} from 'lucide-react';
import Badge from '../Badge';

const DAYS = [
  { id: 1, short: 'Mon', full: 'Monday' },
  { id: 2, short: 'Tue', full: 'Tuesday' },
  { id: 3, short: 'Wed', full: 'Wednesday' },
  { id: 4, short: 'Thu', full: 'Thursday' },
  { id: 5, short: 'Fri', full: 'Friday' },
  { id: 6, short: 'Sat', full: 'Saturday' },
];

const SLOT_TYPE_BADGE = {
  lecture: 'bg-slate-100 text-slate-700 border-slate-200',
  lab: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  tutorial: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  elective: 'bg-purple-50 text-purple-700 border-purple-200',
};

function getIstNow() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dowMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 1 };
  const hh = map.hour === '24' ? '00' : map.hour;
  return {
    dayId: dowMap[map.weekday] || 1,
    isSunday: map.weekday === 'Sun',
    hhmm: `${hh}:${map.minute}`,
  };
}

function SlotCard({
  slot,
  highlightLabel,
  isStaff,
  onOpenChange,
  onRestore,
  onEdit,
  onDelete,
}) {
  const isCancelled = slot.status === 'cancelled';
  const isRescheduled = slot.status === 'rescheduled';
  const effectiveStart = slot.override_start_time || slot.start_time;
  const effectiveEnd = slot.override_end_time || slot.end_time;
  const effectiveRoom = slot.override_room || slot.room;
  const hasRoomSwap = Boolean(slot.override_room && slot.override_room !== slot.room);
  const hasTimeSwap = Boolean(
    slot.override_start_time &&
      (slot.override_start_time !== slot.start_time || slot.override_end_time !== slot.end_time)
  );

  let cardTheme = 'border-slate-200 bg-white hover:border-slate-300';
  if (isCancelled) {
    cardTheme = 'border-rose-200 bg-rose-50/70';
  } else if (isRescheduled) {
    cardTheme = 'border-amber-300 bg-amber-50/70';
  } else if (highlightLabel) {
    cardTheme = 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/15';
  }

  return (
    <div className={`rounded-xl border p-3 shadow-sm transition ${cardTheme}`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
            SLOT_TYPE_BADGE[slot.slot_type] || SLOT_TYPE_BADGE.lecture
          }`}
        >
          {slot.slot_type}
          {slot.elective_group ? ` • ${slot.elective_group}` : ''}
        </span>

        {highlightLabel && !isCancelled && (
          <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
            {highlightLabel}
          </span>
        )}
        {isRescheduled && (
          <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
            Updated
          </span>
        )}
        {isCancelled && (
          <span className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
            Cancelled
          </span>
        )}
      </div>

      <div className="mt-2">
        <div
          className={`text-xs font-bold ${
            isCancelled ? 'text-rose-800 line-through' : 'text-blue-700'
          }`}
        >
          {slot.subject_code}
        </div>
        <h4
          className={`text-sm font-bold leading-snug ${
            isCancelled ? 'text-rose-900/70 line-through' : 'text-slate-900'
          }`}
        >
          {slot.subject_name}
        </h4>
      </div>

      <div className="mt-2.5 space-y-1 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          {hasTimeSwap ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 line-through">
                {slot.start_time}–{slot.end_time}
              </span>
              <span className="font-bold text-amber-900">
                &rarr; {effectiveStart}–{effectiveEnd}
              </span>
            </span>
          ) : (
            <span className="font-medium">
              {effectiveStart}–{effectiveEnd}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          {hasRoomSwap ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 line-through">{slot.room}</span>
              <span className="font-bold text-amber-900">&rarr; {effectiveRoom}</span>
            </span>
          ) : (
            <span>{effectiveRoom || 'TBA'}</span>
          )}
        </div>

        {slot.faculty_name && (
          <div className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{slot.faculty_name}</span>
          </div>
        )}
      </div>

      {slot.override_reason && (isRescheduled || isCancelled) && (
        <div
          className={`mt-2.5 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
            isCancelled
              ? 'bg-rose-100/80 text-rose-900'
              : 'bg-amber-100/80 text-amber-900'
          }`}
        >
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          <span>{slot.override_reason}</span>
        </div>
      )}

      {isStaff && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2.5">
          <button
            type="button"
            onClick={() => onOpenChange?.(slot)}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
          >
            <SlidersHorizontal className="h-3 w-3" />
            Swap / Cancel
          </button>

          {(isRescheduled || isCancelled) && (
            <button
              type="button"
              onClick={() => onRestore?.(slot)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              <RotateCcw className="h-3 w-3" />
              Restore
            </button>
          )}

          <button
            type="button"
            onClick={() => onEdit?.(slot)}
            className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
            title="Edit base slot"
          >
            <Edit3 className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => onDelete?.(slot)}
            className="rounded-lg border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
            title="Delete slot"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function TimetableGrid({
  slots = [],
  isStaff = false,
  onOpenChange,
  onRestore,
  onEdit,
  onDelete,
}) {
  const istNow = useMemo(() => getIstNow(), []);
  const [mobileDay, setMobileDay] = useState(istNow.dayId);

  const slotsByDay = useMemo(() => {
    const grouped = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const s of slots) {
      const d = Number(s.day_of_week);
      if (grouped[d]) grouped[d].push(s);
    }
    return grouped;
  }, [slots]);

  // Identify Current or Next Up class for today
  const highlightMap = useMemo(() => {
    const map = {};
    if (istNow.isSunday) return map;
    const todaySlots = (slotsByDay[istNow.dayId] || []).filter(
      (s) => s.status !== 'cancelled'
    );
    let nextAssigned = false;
    for (const s of todaySlots) {
      const start = s.override_start_time || s.start_time;
      const end = s.override_end_time || s.end_time;
      if (istNow.hhmm >= start && istNow.hhmm <= end) {
        map[s.id] = 'Now';
        nextAssigned = true;
      } else if (!nextAssigned && start > istNow.hhmm) {
        map[s.id] = 'Next Up';
        nextAssigned = true;
      }
    }
    return map;
  }, [slotsByDay, istNow]);

  return (
    <div className="space-y-4">
      {/* Mobile / Tablet Day Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {DAYS.map((day) => {
          const isToday = !istNow.isSunday && istNow.dayId === day.id;
          const active = mobileDay === day.id;
          const count = slotsByDay[day.id]?.length || 0;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setMobileDay(day.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{day.short}</span>
              {isToday && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? 'bg-white' : 'bg-blue-600'
                  }`}
                />
              )}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Selected Day View */}
      <div className="space-y-3 lg:hidden">
        {(slotsByDay[mobileDay] || []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No classes scheduled for {DAYS.find((d) => d.id === mobileDay)?.full}.
          </div>
        ) : (
          (slotsByDay[mobileDay] || []).map((slot) => (
            <SlotCard
              key={slot.id}
              slot={slot}
              highlightLabel={highlightMap[slot.id]}
              isStaff={isStaff}
              onOpenChange={onOpenChange}
              onRestore={onRestore}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        )}
      </div>

      {/* Desktop 6-Column Weekly Grid */}
      <div className="hidden grid-cols-6 gap-3 lg:grid">
        {DAYS.map((day) => {
          const isToday = !istNow.isSunday && istNow.dayId === day.id;
          const daySlots = slotsByDay[day.id] || [];
          return (
            <div
              key={day.id}
              className={`flex flex-col rounded-2xl border p-3 ${
                isToday
                  ? 'border-blue-300 bg-blue-50/30'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900">{day.short}</span>
                  {isToday && <Badge variant="primary">Today</Badge>}
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {daySlots.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5">
                {daySlots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 px-3 py-6 text-center text-xs text-slate-400">
                    No classes
                  </div>
                ) : (
                  daySlots.map((slot) => (
                    <SlotCard
                      key={slot.id}
                      slot={slot}
                      highlightLabel={highlightMap[slot.id]}
                      isStaff={isStaff}
                      onOpenChange={onOpenChange}
                      onRestore={onRestore}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
