export const ADMIN_SECTIONS = [
  'overview',
  'workshops',
  'map',
  'updates',
  'agents',
  'payments',
  'finance',
  'codes',
  'admins',
  'security',
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number];

/** `/admin#payments` opens the payments screen directly. */
export function sectionFromHash(hash: string): AdminSection {
  const name = hash.replace(/^#/, '');
  return ADMIN_SECTIONS.find((section) => section === name) ?? 'overview';
}

const FOLLOW_UP_DAYS = 5;

/** Trials and subscriptions about to end, soonest first. */
export function workshopsToFollowUp<T extends { status: string; daysLeft: number }>(
  workshops: readonly T[],
): T[] {
  return workshops
    .filter(
      (w) => (w.status === 'active' || w.status === 'trial') && w.daysLeft <= FOLLOW_UP_DAYS,
    )
    .sort((a, b) => a.daysLeft - b.daysLeft);
}
