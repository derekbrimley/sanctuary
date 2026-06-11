export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatMonthYear(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

/** Auto-titles, e.g. "Retelling: The Hydra — June 2026" */
export function autoTitle(prefix: string, entityName: string | null): string {
  const when = new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return entityName ? `${prefix}: ${entityName} — ${when}` : `${prefix} — ${when}`;
}
