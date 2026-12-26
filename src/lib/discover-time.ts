// Use the same Indian calendar day as the date printed on each listing.
export function deadlineLabel(deadline: string, now: number): string | null {
  const end = Date.parse(deadline);
  if (!Number.isFinite(end) || end < now) return null;
  const localDay = (timestamp: number) => Math.floor((timestamp + 330 * 60000) / 86400000);
  const days = localDay(end) - localDay(now);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return days <= 7 ? `${days} days left` : null;
}
