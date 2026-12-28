// Voice test from PRD section 7.
//   npm run voice-test
// If a "voice-tests" folder has recordings (1.m4a, 2.m4a ... 10.m4a), they are used.
// Otherwise a computer voice says the ten sentences. That only proves the steps connect.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { parseMeal, parseWorkout, speak, transcribe, type Meter } from "../src/lib/ai";
import { mealKeyterms, workoutKeyterms } from "../src/lib/ai/keyterms";
import type { PreviousEntry } from "../src/lib/ai/schemas";
import { openLocalDatabase } from "../src/lib/data/local-db";
import type { Exercise } from "../src/lib/logic/workout";

const S = (name: string, sets: string) => `${name}: ${sets}`;
const SENTENCES: { said: string; voice: string; kind: "workout" | "meal"; want: string }[] = [
  { said: "Teen set leg press, 15 reps, 40 kilo", voice: "तीन सेट leg press, 15 reps, 40 किलो", kind: "workout", want: S("Leg press", "15x40, 15x40, 15x40") },
  { said: "Leg extension, 3 sets of 15, 25, 30 aur 35 kg", voice: "Leg extension, 3 sets of 15, 25, 30 और 35 kg", kind: "workout", want: S("Leg extension", "15x25, 15x30, 15x35") },
  { said: "Bench press ka ek set, 12 reps, 50 kilo", voice: "Bench press का एक सेट, 12 reps, 50 किलो", kind: "workout", want: S("Bench press", "12x50") },
  { said: "Lat pulldown 4 set, 10 reps, 45 kilo", voice: "Lat pulldown 4 set, 10 reps, 45 किलो", kind: "workout", want: S("Lat pulldown", "10x45, 10x45, 10x45, 10x45") },
  { said: "Push-ups, teen set, 20 reps", voice: "Push-ups, तीन सेट, 20 reps", kind: "workout", want: S("Push-up", "20xbody, 20xbody, 20xbody") },
  { said: "Dumbbell curl, 10 kilo, 12 reps, 3 set", voice: "Dumbbell curl, 10 किलो, 12 reps, 3 set", kind: "workout", want: S("Dumbbell curl", "12x10, 12x10, 12x10") },
  { said: "Nahi, 40 nahi, 45 kilo", voice: "नहीं, 40 नहीं, 45 किलो", kind: "workout", want: `correction of ${S("Leg press", "15x45, 15x45, 15x45")}` },
  { said: "Do roti, ek katori dal, 100 gram paneer aur dahi", voice: "दो रोटी, एक कटोरी दाल, 100 ग्राम पनीर और दही", kind: "meal", want: "2 roti, 1 katori dal, 100 gram paneer, dahi (assumed)" },
  { said: "Ek scoop whey paani ke saath", voice: "एक scoop whey पानी के साथ", kind: "meal", want: "1 scoop whey" },
  { said: "Subah chaar ande aur do brown bread", voice: "सुबह चार अंडे और दो brown bread", kind: "meal", want: "4 egg, 2 brown bread" },
];

const meter: Meter = (_kind, call) => call();
const previous: PreviousEntry = {
  exerciseId: "leg_press", name: "Leg press",
  sets: [1, 2, 3].map(() => ({ reps: 15, weight: 40, unit: "kg" as const, bodyweight: false })),
};

async function main() {
  const own = path.resolve("voice-tests");
  const recordings = existsSync(own) ? readdirSync(own).filter((f) => /\.(m4a|mp4|webm|wav|mp3|ogg)$/i.test(f)).sort((a, b) => parseInt(a) - parseInt(b)) : [];
  const generated = path.resolve("voice-tests-generated");
  mkdirSync(generated, { recursive: true });
  console.log(recordings.length ? `Using ${recordings.length} of your recordings\n` : "No recordings found. Using a computer voice.\n");

  const pg: PGlite = await openLocalDatabase();
  const known = (await pg.query<Exercise>("select * from exercises")).rows;
  const only = process.argv[2]?.split(",").map(Number);
  const report: string[] = [];

  for (const [i, s] of SENTENCES.entries()) {
    if (only && !only.includes(i + 1)) continue;
    try {
      let file: string;
      if (recordings.length) {
        const found = recordings.find((f) => parseInt(f) === i + 1) ?? recordings[i];
        if (!found) continue;
        file = path.join(own, found);
      } else {
        file = path.join(generated, `${i + 1}.mp3`);
        if (!existsSync(file)) writeFileSync(file, (await speak(meter, s.voice, "hi")).bytes);
      }
      const ext = path.extname(file).toLowerCase();
      const type = { ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".webm": "audio/webm", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" }[ext]!;
      const started = Date.now();
      const keyterms = s.kind === "meal" ? mealKeyterms() : workoutKeyterms(["Leg press"], known.map((e) => e.name));
      const text = await transcribe(meter, readFileSync(file), type, keyterms);
      const heard = Date.now();
      let got: string;
      if (s.kind === "meal") {
        got = (await parseMeal(meter, text)).map((f) => `${f.amount} ${f.unit} ${f.name}${f.assumed ? " (assumed)" : ""} [~${f.protein_g} g protein, ${f.calories} kcal]`).join(", ");
      } else {
        const r = await parseWorkout(meter, { text, known, current: null, previous: i === 6 ? previous : null });
        got = (r.correctsPrevious ? "correction of " : "") + r.exercises.map((e) => S(e.exerciseId ? e.name : `${e.name} (not in list)`, e.sets.map((x) => `${x.reps ?? "?"}x${x.bodyweight ? "body" : x.weight ?? "?"}${x.unit === "lb" ? "lb" : ""}`).join(", "))).join(" | ") + (r.unclear.length ? ` | unclear: ${r.unclear}` : "");
      }
      const verdict = s.kind === "workout" ? (got === s.want ? "PASS" : "CHECK") : "READ";
      report.push(`${i + 1}. ${verdict}\n   said:   ${s.said}\n   heard:  ${text}\n   wanted: ${s.want}\n   got:    ${got}\n   time:   hearing ${heard - started} ms, understanding ${Date.now() - heard} ms`);
    } catch (error) {
      report.push(`${i + 1}. FAILED\n   said: ${s.said}\n   error: ${error instanceof Error ? error.message.slice(0, 400) : "unknown"}`);
    }
    console.log(report[report.length - 1], "\n");
  }
  writeFileSync(path.join(generated, "last-result.txt"), report.join("\n\n"));
  await pg.close();
}

void main();
