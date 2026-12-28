import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sectionFromHash, workshopsToFollowUp } from '../components/admin/adminSections.ts';

describe('admin panel sections', () => {
  it('opens the section named in the link', () => {
    assert.equal(sectionFromHash('#payments'), 'payments');
    assert.equal(sectionFromHash('#security'), 'security');
  });

  it('falls back to the overview for an unknown or empty link', () => {
    assert.equal(sectionFromHash(''), 'overview');
    assert.equal(sectionFromHash('#nimporte'), 'overview');
  });

  it('lists accesses ending within five days, soonest first', () => {
    const rows = [
      { id: 1, status: 'active', daysLeft: 4 },
      { id: 2, status: 'trial', daysLeft: 1 },
      { id: 3, status: 'active', daysLeft: 20 },
      { id: 4, status: 'expired', daysLeft: 0 },
      { id: 5, status: 'suspended', daysLeft: 2 },
    ];
    assert.deepEqual(
      workshopsToFollowUp(rows).map((w) => w.id),
      [2, 1],
    );
    assert.equal(rows[0].id, 1);
  });
});
