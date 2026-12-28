// Times are stored in UTC. A "day" is always a day in the user's own time zone.
import { APP } from "@/config/app";

export type Day = string; // "2026-12-29"

export function safeTimeZone(zone: string | null | undefined): string {
  try {
    if (!zone) return APP.defaultTimeZone;
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone;
  } catch {
    return APP.defaultTimeZone;
  }
}

function parts(date: Date, zone: string) {
  const out: Record<string, number> = {};
  for (const p of new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(date)) if (p.type !== "literal") out[p.type] = Number(p.value);
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function dayOf(date: Date | string, zone: string): Day {
  const p = parts(new Date(date), zone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** "18:05" in the user's time zone. */
export function clockOf(date: Date | string, zone: string): string {
  const p = parts(new Date(date), zone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function isDay(value: unknown): value is Day {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function addDays(day: Day, n: number): Day {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The exact moment when a clock in `zone` shows this day and time. */
export function momentAt(day: Day, clock: string, zone: string): Date {
  const wanted = Date.parse(`${day}T${clock.length === 5 ? `${clock}:00` : clock}Z`);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = parts(new Date(guess), zone);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    if (shown === wanted) break;
    guess += wanted - shown;
  }
  return new Date(guess);
}

/** First moment of the day, and first moment of the day after `days` days. */
export function dayRange(day: Day, zone: string, days = 1): { from: string; to: string } {
  return {
    from: momentAt(day, "00:00", zone).toISOString(),
    to: momentAt(addDays(day, days), "00:00", zone).toISOString(),
  };
}

/** Weeks run Monday to Sunday. */
export function weekStart(day: Day): Day {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // Sunday = 0
  return addDays(day, -((weekday + 6) % 7));
}

/** "Tue 29 Dec" */
export function shortDay(day: Day): string {
  const d = new Date(`${day}T00:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(d);
  return `${f({ weekday: "short" })} ${d.getUTCDate()} ${f({ month: "short" })}`;
}

export function dayName(day: Day, today: Day): string {
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  return shortDay(day);
}

/** "18:05" to "6:05 pm" */
export function friendlyClock(clock: string): string {
  const [h, m] = clock.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "am" : "pm"}`;
}
