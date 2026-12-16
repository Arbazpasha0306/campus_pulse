import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePassCode, signQrPayload, verifyQrPayload } from '../src/utils/qrToken.js';
import { cancelRegistration, registerForEvent } from '../src/services/eventService.js';

const SECRET = 'unit-test-qr-signing-secret-1234567890';

test('qrToken signs and verifies payload and rejects tampered tokens', async () => {
  const passCode = generatePassCode();
  assert.equal(passCode.length, 8);

  const token = await signQrPayload(
    { regId: 'reg-1', eventId: 'evt-1', userId: 'usr-1', passCode },
    SECRET
  );

  const ok = await verifyQrPayload(token, SECRET);
  assert.equal(ok.valid, true);
  assert.equal(ok.payload.eventId, 'evt-1');
  assert.equal(ok.payload.passCode, passCode);

  // Tamper signature
  const [bodyPart, sigPart] = token.split('.');
  const tamperedSig = bodyPart + '.' + (sigPart[0] === 'A' ? 'B' : 'A') + sigPart.slice(1);
  const badSig = await verifyQrPayload(tamperedSig, SECRET);
  assert.equal(badSig.valid, false);

  // Tamper payload
  const fakePayload = Buffer.from(
    JSON.stringify({ regId: 'reg-1', eventId: 'evt-999', userId: 'usr-1', passCode })
  ).toString('base64url');
  const badPayload = await verifyQrPayload(`${fakePayload}.${sigPart}`, SECRET);
  assert.equal(badPayload.valid, false);

  // Malformed
  assert.equal((await verifyQrPayload('not-a-token', SECRET)).valid, false);
});

/**
 * Minimal stateful D1 mock testing atomic seat cap and waitlist promotion logic in eventService.
 */
function createMockEnv({ capacity = 1 } = {}) {
  const state = {
    event: {
      id: 'evt-test',
      title: 'Atomic Seat Cap Lab',
      location: 'Lab 101',
      status: 'published',
      registration_deadline: null,
      max_capacity: capacity,
      registered_count: 0,
    },
    registrations: [],
    notifications: [],
  };

  const db = {
    async batch(stmts) {
      const results = [];
      for (const s of stmts) {
        results.push(await s.run());
      }
      return results;
    },
    prepare(sql) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      return {
        bind(...args) {
          return {
            async first() {
              if (normalized.startsWith('SELECT * FROM events WHERE id = ?')) {
                return state.event.id === args[0] ? { ...state.event } : null;
              }
              if (normalized.startsWith('SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ?')) {
                return state.registrations.find((r) => r.event_id === args[0] && r.user_id === args[1]) || null;
              }
              if (normalized.includes("FROM event_registrations WHERE event_id = ? AND user_id = ? AND status IN ('registered', 'waitlisted', 'attended')")) {
                return state.registrations.find(
                  (r) => r.event_id === args[0] && r.user_id === args[1] && ['registered', 'waitlisted', 'attended'].includes(r.status)
                ) || null;
              }
              if (normalized.startsWith('SELECT * FROM event_registrations WHERE id = ?')) {
                return state.registrations.find((r) => r.id === args[0]) || null;
              }
              if (normalized.includes("WHERE event_id = ? AND status = 'waitlisted' ORDER BY registered_at ASC")) {
                const waitlisted = state.registrations
                  .filter((r) => r.event_id === args[0] && r.status === 'waitlisted')
                  .sort((a, b) => a.registered_at.localeCompare(b.registered_at) || a.id.localeCompare(b.id));
                return waitlisted[0] || null;
              }
              if (normalized.startsWith('SELECT COUNT(*) AS ahead FROM event_registrations')) {
                const ahead = state.registrations.filter(
                  (r) =>
                    r.event_id === args[0] &&
                    r.status === 'waitlisted' &&
                    (r.registered_at < args[1] || (r.registered_at === args[2] && r.id <= args[3]))
                ).length;
                return { ahead };
              }
              return null;
            },
            async all() {
              if (normalized.includes('FROM users u')) {
                // Return matching targetUserIds
                const ids = args.slice(0);
                return {
                  results: ids.map((id) => ({
                    id,
                    club_alerts_enabled: 1,
                    event_alerts_enabled: 1,
                    placement_alerts_enabled: 1,
                    timetable_alerts_enabled: 1,
                    push_enabled: 1,
                    quiet_hours_enabled: 0,
                  })),
                };
              }
              if (normalized.includes('FROM push_subscriptions')) {
                return { results: [] };
              }
              return { results: [] };
            },
            async run() {
              if (normalized.startsWith('UPDATE events SET registered_count = registered_count + 1')) {
                if (
                  state.event.id === args[1] &&
                  ['published', 'upcoming', 'ongoing'].includes(state.event.status) &&
                  (state.event.max_capacity === null || state.event.registered_count < state.event.max_capacity)
                ) {
                  state.event.registered_count += 1;
                  return { meta: { changes: 1 } };
                }
                return { meta: { changes: 0 } };
              }
              if (normalized.startsWith('UPDATE events SET registered_count = MAX(0, registered_count - 1)')) {
                state.event.registered_count = Math.max(0, state.event.registered_count - 1);
                return { meta: { changes: 1 } };
              }
              if (normalized.startsWith('INSERT INTO event_registrations')) {
                const isRegistered = normalized.includes("'registered'");
                state.registrations.push({
                  id: args[0],
                  event_id: args[1],
                  user_id: args[2],
                  status: isRegistered ? 'registered' : 'waitlisted',
                  notes: args[3],
                  qr_token: isRegistered ? args[4] : null,
                  pass_code: isRegistered ? args[5] : null,
                  registered_at: isRegistered ? args[6] : args[4],
                });
                return { meta: { changes: 1 } };
              }
              if (normalized.startsWith("UPDATE event_registrations SET status = 'cancelled'")) {
                const reg = state.registrations.find((r) => r.id === args[1]);
                if (reg) {
                  reg.status = 'cancelled';
                  reg.qr_token = null;
                  reg.pass_code = null;
                }
                return { meta: { changes: 1 } };
              }
              if (normalized.startsWith("UPDATE event_registrations SET status = 'registered', qr_token = ?, pass_code = ?")) {
                const reg = state.registrations.find((r) => r.id === args[3]);
                if (reg) {
                  reg.status = 'registered';
                  reg.qr_token = args[0];
                  reg.pass_code = args[1];
                }
                return { meta: { changes: 1 } };
              }
              if (normalized.startsWith('INSERT INTO notifications')) {
                state.notifications.push({
                  id: args[0],
                  user_id: args[1],
                  title: args[2],
                  body: args[3],
                  priority: args[7],
                });
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };

  return { DB: db, QR_SIGNING_SECRET: SECRET, _state: state };
}

test('registerForEvent caps capacity atomically and cancelRegistration auto-promotes earliest waitlisted user', async () => {
  const env = createMockEnv({ capacity: 1 });

  const r1 = await registerForEvent(env, { id: 'user-1' }, 'evt-test');
  assert.equal(r1.status, 'registered');
  assert.ok(r1.registration.qrToken);
  assert.equal(env._state.event.registered_count, 1);

  const r2 = await registerForEvent(env, { id: 'user-2' }, 'evt-test');
  assert.equal(r2.status, 'waitlisted');
  assert.equal(r2.registration.waitlistPosition, 1);
  assert.equal(env._state.event.registered_count, 1); // Never oversells!

  await new Promise((resolve) => setTimeout(resolve, 5));

  const r3 = await registerForEvent(env, { id: 'user-3' }, 'evt-test');
  assert.equal(r3.status, 'waitlisted');
  assert.equal(r3.registration.waitlistPosition, 2);

  // Cancel user-1 -> user-2 promoted automatically, registered_count stays 1, notification sent to user-2
  const cancelRes = await cancelRegistration(env, { id: 'user-1' }, 'evt-test');
  assert.equal(cancelRes.promotedUserId, 'user-2');
  assert.equal(env._state.event.registered_count, 1);

  const user2Reg = env._state.registrations.find((r) => r.user_id === 'user-2');
  assert.equal(user2Reg.status, 'registered');
  assert.ok(user2Reg.pass_code);
  assert.ok(user2Reg.qr_token);

  const promoNotif = env._state.notifications.find(
    (n) => n.user_id === 'user-2' && n.title.includes('Off the Waitlist')
  );
  assert.ok(promoNotif);
});
