/**
 * Pure helper computing structured diff + human-readable summary for timetable slot updates.
 *
 * @param {object} existingSlot
 * @param {object} changePayload
 * @returns {{ hasChanges: boolean, changeType: string, previousValues: object, newValues: object, summary: string }}
 */
export function computeSlotDiff(existingSlot, changePayload = {}) {
  const action = changePayload.action || changePayload.change_type;
  const reason = typeof changePayload.reason === 'string' ? changePayload.reason.trim() : '';

  const currentRoom = (existingSlot.override_room || existingSlot.room || '').trim();
  const currentStart = existingSlot.override_start_time || existingSlot.start_time;
  const currentEnd = existingSlot.override_end_time || existingSlot.end_time;
  const subjectLabel = `${existingSlot.subject_code} ${existingSlot.subject_name}`.trim();

  if (action === 'cancelled') {
    if (
      existingSlot.status === 'cancelled' &&
      (existingSlot.override_reason || '').trim() === reason
    ) {
      return {
        hasChanges: false,
        changeType: 'cancelled',
        previousValues: {},
        newValues: {},
        summary: '',
      };
    }

    return {
      hasChanges: true,
      changeType: 'cancelled',
      previousValues: {
        status: existingSlot.status || 'scheduled',
        room: currentRoom,
        start_time: currentStart,
        end_time: currentEnd,
      },
      newValues: {
        status: 'cancelled',
      },
      summary: `${subjectLabel} cancelled${reason ? ` — ${reason}` : ''}`,
    };
  }

  if (action === 'room_swap') {
    const nextRoom = (changePayload.override_room ?? changePayload.room ?? '').trim();
    if (!nextRoom || (nextRoom === currentRoom && existingSlot.status !== 'cancelled')) {
      return {
        hasChanges: false,
        changeType: 'room_swap',
        previousValues: {},
        newValues: {},
        summary: '',
      };
    }

    return {
      hasChanges: true,
      changeType: 'room_swap',
      previousValues: {
        room: currentRoom,
      },
      newValues: {
        room: nextRoom,
      },
      summary: `${subjectLabel} moved from ${currentRoom || 'TBA'} to ${nextRoom}`,
    };
  }

  if (action === 'rescheduled') {
    const nextStart = (changePayload.override_start_time || currentStart || '').trim();
    const nextEnd = (changePayload.override_end_time || currentEnd || '').trim();
    const nextRoom = (changePayload.override_room ?? '').trim() || currentRoom;

    const timeChanged = nextStart !== currentStart || nextEnd !== currentEnd;
    const roomChanged = nextRoom !== currentRoom;

    if (!timeChanged && !roomChanged && existingSlot.status !== 'cancelled') {
      return {
        hasChanges: false,
        changeType: 'rescheduled',
        previousValues: {},
        newValues: {},
        summary: '',
      };
    }

    let summary;
    if (timeChanged && roomChanged) {
      summary = `${subjectLabel} rescheduled from ${currentStart}–${currentEnd} (${currentRoom || 'TBA'}) to ${nextStart}–${nextEnd} (${nextRoom})`;
    } else if (timeChanged) {
      summary = `${subjectLabel} rescheduled from ${currentStart}–${currentEnd} to ${nextStart}–${nextEnd}`;
    } else {
      summary = `${subjectLabel} moved from ${currentRoom || 'TBA'} to ${nextRoom}`;
    }

    return {
      hasChanges: true,
      changeType: 'rescheduled',
      previousValues: {
        start_time: currentStart,
        end_time: currentEnd,
        room: currentRoom,
      },
      newValues: {
        start_time: nextStart,
        end_time: nextEnd,
        room: nextRoom,
      },
      summary,
    };
  }

  return {
    hasChanges: false,
    changeType: action || 'updated',
    previousValues: {},
    newValues: {},
    summary: '',
  };
}
