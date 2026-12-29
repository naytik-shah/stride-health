import { describeSets, type SavedSet } from "@/lib/logic/workout";

/** Last time's sets as plates, like "15 x 40". */
export function LastTime({ when, sets }: { when: string; sets: SavedSet[] }) {
  const units = [...new Set(sets.filter((s) => !s.bodyweight).map((s) => s.unit))];
  const oneUnit = units.length === 1;
  const inside = (s: SavedSet) => (s.bodyweight ? `${s.reps} reps` : `${s.reps} x ${s.weight}${oneUnit ? "" : ` ${s.unit}`}`);
  const columns = sets.length === 4 ? 2 : Math.min(sets.length, 3);
  return (
    <>
      <p className="text-small text-deep-soft">{when}{oneUnit ? ` (reps x ${units[0]})` : ""}</p>
      <ul aria-label={`${when}: ${describeSets(sets)}`} className="mt-2.5 grid gap-0.75" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {sets.map((s, i) => <li key={i} className="plate">{inside(s)}</li>)}
      </ul>
    </>
  );
}
