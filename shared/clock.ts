export function formatClock(gameMinutes: number): string {
  const wrapped = ((gameMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const minutes = Math.floor(wrapped % 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function dayFromMinutes(totalGameMinutes: number): number {
  return Math.floor(totalGameMinutes / 1440) + 1;
}
