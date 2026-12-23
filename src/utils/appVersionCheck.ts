export function shouldReloadForNewVersion(
  knownVersion: string | null,
  serverVersion: string | null,
  alreadyReloadedVersion: string | null,
): boolean {
  if (!serverVersion || typeof serverVersion !== 'string') return false;
  if (!knownVersion) return false;
  if (knownVersion === serverVersion) return false;
  if (alreadyReloadedVersion === serverVersion) return false;
  return true;
}
