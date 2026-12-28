export interface Supplement {
  id: string;
  name: string;
  at_time: string; // "09:00:00"
  taken: boolean;
}

/** `now`: its time has come today, or it is already ticked. The order never changes, so nothing jumps under the finger. */
export function sortSupplements(list: Supplement[], clock: string) {
  const byTime = [...list].sort((a, b) => a.at_time.localeCompare(b.at_time) || a.name.localeCompare(b.name));
  const time = clock.slice(0, 5);
  const isNow = (s: Supplement) => s.taken || s.at_time.slice(0, 5) <= time;
  return { now: byTime.filter(isNow), later: byTime.filter((s) => !isNow(s)) };
}
