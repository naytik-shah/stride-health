export interface Supplement {
  id: string;
  name: string;
  at_time: string; // "09:00:00"
  taken: boolean;
}

/** Due = its time has come today and it is not ticked yet. */
export function sortSupplements(list: Supplement[], clock: string) {
  const byTime = [...list].sort((a, b) => a.at_time.localeCompare(b.at_time) || a.name.localeCompare(b.name));
  const now = clock.slice(0, 5);
  return {
    due: byTime.filter((s) => !s.taken && s.at_time.slice(0, 5) <= now),
    taken: byTime.filter((s) => s.taken),
    later: byTime.filter((s) => !s.taken && s.at_time.slice(0, 5) > now),
  };
}
