import test from 'node:test';
import assert from 'node:assert/strict';
import { createRealtimeBus, formatSseFrame, parseSseFrames } from './realtimeBus';

test('parseSseFrames decodes multiple frames and preserves partial tail', () => {
  const chunk1 =
    ': ping\n\n' +
    formatSseFrame('workshop:created', { type: 'workshop:created', ts: '2026-01-01T00:00:00Z' }) +
    'event: payment:reviewed\ndata: {"type":"payment:rev';
  const r1 = parseSseFrames(chunk1);
  assert.equal(r1.frames.length, 1);
  assert.equal(r1.frames[0].event, 'workshop:created');
  assert.ok(r1.rest.includes('payment:reviewed'));

  const r2 = parseSseFrames(r1.rest + 'iewed","ts":"2026-01-01T00:00:01Z"}\n\n');
  assert.equal(r2.frames.length, 1);
  assert.equal(r2.frames[0].event, 'payment:reviewed');
  assert.equal(r2.rest, '');
});

test('realtimeBus routes events strictly to targeted admin, agent, and user subscribers', () => {
  const bus = createRealtimeBus();
  const adminEvents: string[] = [];
  const agent1Events: string[] = [];
  const agent2Events: string[] = [];
  const userAEvents: string[] = [];
  const userBEvents: string[] = [];

  const uAdmin = bus.subscribe({
    kind: 'user',
    uid: 'admin-1',
    email: 'admin@example.com',
    isAdmin: true,
    send: (chunk) => adminEvents.push(chunk),
  });
  const uAgent1 = bus.subscribe({
    kind: 'agent',
    agentId: 7,
    send: (chunk) => agent1Events.push(chunk),
  });
  const uAgent2 = bus.subscribe({
    kind: 'agent',
    agentId: 9,
    send: (chunk) => agent2Events.push(chunk),
  });
  const uUserA = bus.subscribe({
    kind: 'user',
    uid: 'u-a',
    email: 'tailor.a@example.com',
    isAdmin: false,
    send: (chunk) => userAEvents.push(chunk),
  });
  const uUserB = bus.subscribe({
    kind: 'user',
    uid: 'u-b',
    email: 'tailor.b@example.com',
    isAdmin: false,
    send: (chunk) => userBEvents.push(chunk),
  });

  // Referral linked by userA to agent 7 -> reaches admin, agent 7, and userA only
  const count1 = bus.publish(
    { type: 'referral:linked', actor: 'user', agentId: 7 },
    { admin: true, agentId: 7, userEmail: 'TAILOR.A@EXAMPLE.COM' },
  );
  assert.equal(count1, 3);
  assert.equal(adminEvents.length, 1);
  assert.equal(agent1Events.length, 1);
  assert.equal(agent2Events.length, 0);
  assert.equal(userAEvents.length, 1);
  assert.equal(userBEvents.length, 0);

  // Admin validates payment for userB -> reaches admin and userB only
  const count2 = bus.publish(
    { type: 'payment:reviewed', actor: 'admin', status: 'approved' },
    { admin: true, userUid: 'u-b' },
  );
  assert.equal(count2, 2);
  assert.equal(adminEvents.length, 2);
  assert.equal(userBEvents.length, 1);
  assert.equal(userAEvents.length, 1);

  uAdmin();
  uAgent1();
  uAgent2();
  uUserA();
  uUserB();
  assert.equal(bus.subscriberCount(), 0);
});
