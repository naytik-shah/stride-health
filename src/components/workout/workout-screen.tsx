"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { InBar, MicButton } from "@/components/app/mic-button";
import { SpeakOrType } from "@/components/app/speak-or-type";
import { TopBar } from "@/components/app/top-bar";
import { useSpeakNow } from "@/components/app/use-speak-now";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { HeardWorkout, PreviousEntry } from "@/lib/ai/schemas";
import { callApi, useDraft } from "@/lib/client";
import { addHeard, changeTo, goTo, newDraft, readWorkoutDraft, removeExercise, setsOf, workoutKey } from "@/lib/logic/draft";
import { clockOf, dayName, dayOf, friendlyClock } from "@/lib/logic/time";
import { prefillSet, whatIsMissing, type DraftSet, type Exercise, type LastSets, type WorkoutDraft } from "@/lib/logic/workout";
import type { Routine } from "@/lib/data";
import { ExercisePicker } from "./exercise-picker";
import { HeardSheet } from "./heard-sheet";
import { LastTime } from "./last-time";
import { SetRow } from "./set-row";
import { Stepper } from "./stepper";

interface Props { userId: string; zone: string; today: string; exercises: Exercise[]; routines: Routine[]; last: LastSets }

export function WorkoutScreen(props: Props) {
  const [draft, setDraft, ready] = useDraft<WorkoutDraft>(workoutKey(props.userId), readWorkoutDraft);
  const { speakNow, ask, done } = useSpeakNow();
  // The mic on another screen brought the user here. Without a running workout, an empty one is started for them.
  const startEmpty = ready && speakNow && !draft;
  useEffect(() => { if (startEmpty) setDraft(newDraft(crypto.randomUUID(), new Date())); }, [startEmpty, setDraft]);

  if (!ready || startEmpty) return <div role="status" className="px-5 pt-5 text-title font-bold text-iron-soft">Opening your workout</div>;
  if (draft) return <ActiveWorkout {...props} draft={draft} setDraft={setDraft} listenNow={speakNow} onListening={done} />;
  return (
    <>
      <StartWorkout {...props} setDraft={setDraft} />
      <InBar><MicButton label="Say a set" onClick={ask} /></InBar>
    </>
  );
}

function StartWorkout({ routines, exercises, setDraft }: Props & { setDraft: (d: WorkoutDraft) => void }) {
  const names = (r: Routine) => r.exerciseIds.map((id) => exercises.find((e) => e.id === id)?.name).filter(Boolean).join(", ");
  return (
    <>
      <TopBar title="Workout" />
      <div className="mat">
        <Button variant="lift" size="big" wide onClick={() => setDraft(newDraft(crypto.randomUUID(), new Date()))}>Start empty workout</Button>
      </div>
      <section className="mat mt-gap">
        <h2 className="text-title">Your routines</h2>
        {routines.length === 0 && <p className="mt-1 text-iron-soft">A routine is a list of exercises you repeat, like Leg day. Make one, then start it with one tap.</p>}
        <ul className="mt-1 divide-y">
          {routines.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-body font-bold">{r.name}</h3>
                <p className="line-clamp-2 text-small text-iron-soft">{names(r)}</p>
              </div>
              <Link href={`/workout/routines/${r.id}`} aria-label={`Edit ${r.name}`} className="grid min-h-tap place-items-center px-2 font-bold">Edit</Link>
              <Button variant="lift" aria-label={`Start ${r.name}`} onClick={() => setDraft(newDraft(crypto.randomUUID(), new Date(), r))}>Start</Button>
            </li>
          ))}
        </ul>
        <Button asChild variant="line" wide className="mt-3"><Link href="/workout/routines/new"><PlusIcon className="size-6" />New routine</Link></Button>
      </section>
    </>
  );
}

function ActiveWorkout({ userId, zone, today, exercises: given, last, draft, setDraft, listenNow, onListening }: Props & {
  draft: WorkoutDraft; setDraft: (d: WorkoutDraft | null) => void; listenNow: boolean; onListening: () => void;
}) {
  const [added, setAdded] = useState<Exercise[]>([]);
  const exercises = [...given, ...added.filter((a) => !given.some((g) => g.id === a.id))];
  const [picking, setPicking] = useState<"no" | "add" | "change">("no");
  const [throwing, setThrowing] = useState(false);
  const [next, setNext] = useState<{ at: string; set: DraftSet } | null>(null); // the "next set" numbers, once touched
  const [heard, setHeard] = useState<{ result: HeardWorkout; said: string } | null>(null);
  const [missing, setMissing] = useState(false);

  const entry = draft.exercises[draft.current];
  const exercise = entry && exercises.find((e) => e.id === entry.exerciseId);
  const lastTime = entry && last[entry.exerciseId];
  const at = entry ? `${entry.exerciseId}:${entry.sets.length}` : "";
  const nextSet = next?.at === at ? next.set : prefillSet(lastTime?.sets, entry?.sets ?? [], exercise ?? { bodyweight: false });
  const changeNext = (set: DraftSet) => { setNext({ at, set }); setMissing(false); };
  const total = draft.exercises.reduce((n, e) => n + e.sets.length, 0);
  const hasGaps = draft.exercises.some((e) => e.sets.some(whatIsMissing));
  const step = nextSet.unit === "kg" ? 2.5 : 5;

  // Send the pending entry, else the current exercise, so "nahi, 45 kilo" knows what to change.
  const pending = heard?.result.exercises.at(-1);
  const previous: PreviousEntry | null = pending ?? (entry?.sets.length && exercise ? { exerciseId: exercise.id, name: exercise.name, sets: entry.sets } : null);
  const understand = async (text: string) => {
    const result = await callApi<HeardWorkout>("/api/ai/parse-workout", { text, current: exercise?.id ?? null, previous });
    if (heard && result.exercises.length) {
      // A correction said inside the review panel changes the entry that is waiting there.
      const kept = result.correctsPrevious ? heard.result.exercises.slice(0, -1) : heard.result.exercises;
      setHeard({ said: text, result: { exercises: [...kept, ...result.exercises], correctsPrevious: heard.result.correctsPrevious, unclear: result.unclear } });
    } else if (heard) setHeard({ ...heard, result: { ...heard.result, unclear: result.unclear.length ? result.unclear : [text] } });
    else setHeard({ result, said: text });
  };

  return (
    <>
      <TopBar title={draft.title} note={`Started ${friendlyClock(clockOf(draft.startedAt, zone))}`} />

      {entry && exercise ? (
        <>
        <section className="deep-card" aria-label="Current exercise">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="wide-title min-w-0 pt-2 text-[1.875rem] leading-[1.05] break-words">{exercise.name}</h2>
            <button type="button" className="-mr-1 min-h-tap shrink-0 px-1 font-bold underline underline-offset-4" onClick={() => setPicking("change")}>Change</button>
          </div>
          {lastTime ? <LastTime when={dayName(dayOf(lastTime.finished_at, zone), today) === "Today" ? "Earlier today" : `Last time, ${dayName(dayOf(lastTime.finished_at, zone), today)}`} sets={lastTime.sets} />
            : <p className="text-small text-deep-soft">First time here. These numbers will be ready next time.</p>}
        </section>
        <section className="mat mt-gap" aria-label="Sets">
          {entry.sets.length > 0 && (
            <ul className="-mt-2 mb-2 divide-y border-b">
              {entry.sets.map((s, i) => (
                <SetRow key={i} index={i} name={exercise.name} set={s}
                  onChange={(changed) => setDraft(setsOf(draft, draft.current, entry.sets.map((x, j) => (j === i ? changed : x))))}
                  onRemove={() => setDraft(setsOf(draft, draft.current, entry.sets.filter((_, j) => j !== i)))} />
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Stepper whole label="Reps" step={1} value={nextSet.reps} onChange={(reps) => changeNext({ ...nextSet, reps })}><span className="font-bold">reps</span></Stepper>
            {nextSet.bodyweight ? (
              <div className="flex flex-col">
                <p className="flex h-18 items-center justify-center text-title font-bold">Bodyweight</p>
                <Button variant="plain" className="mt-1 min-h-16 bg-lift-wash" onClick={() => changeNext({ ...nextSet, bodyweight: false })}>Add weight</Button>
              </div>
            ) : (
              <div>
                <Stepper label="Weight" step={step} value={nextSet.weight} onChange={(weight) => changeNext({ ...nextSet, weight })}>
                  <button type="button" aria-label={`Unit is ${nextSet.unit}. Tap to change`} className="min-h-tap min-w-tap pr-3 text-left font-bold" onClick={() => changeNext({ ...nextSet, unit: nextSet.unit === "kg" ? "lb" : "kg" })}>{nextSet.unit}</button>
                </Stepper>
                <button type="button" className="min-h-tap w-full text-small text-iron-soft" onClick={() => changeNext({ ...nextSet, weight: null, bodyweight: true })}>no weight</button>
              </div>
            )}
          </div>
          {missing && <p role="alert" className="mt-2 font-semibold text-live">Set the {whatIsMissing(nextSet) ?? "reps"} first.</p>}
          <Button variant="lift" size="big" wide className="mt-3" onClick={() => {
            if (whatIsMissing(nextSet)) return setMissing(true);
            setMissing(false);
            setDraft(setsOf(draft, draft.current, [...entry.sets, nextSet]));
          }}>
            Add set {entry.sets.length + 1}
          </Button>
        </section>
        </>
      ) : (
        <section className="mat">
          <h2 className="text-title">What are you doing first?</h2>
          <p className="mt-1 mb-4 text-iron-soft">Say your first set with the mic below, or choose an exercise.</p>
          <Button variant="lift" size="big" wide onClick={() => setPicking("add")}>Choose an exercise</Button>
          <Button variant="quiet" wide className="mt-2 text-iron-soft" onClick={() => setDraft(null)}>Go back</Button>
        </section>
      )}

      {draft.exercises.length > 0 && <section className="mat mt-gap" aria-label="All exercises">
          <ul className="-mt-2 mb-4 divide-y">
            {draft.exercises.map((e, i) => {
              const name = exercises.find((x) => x.id === e.exerciseId)?.name ?? "Exercise";
              const gaps = e.sets.some(whatIsMissing);
              return (
                <li key={e.exerciseId} className="flex items-center">
                  <button type="button" aria-current={i === draft.current} className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 text-left" onClick={() => { setDraft({ ...draft, current: i }); setMissing(false); scrollTo({ top: 0, behavior: "smooth" }); }}>
                    <span className="flex min-w-0 items-center gap-2.5 font-bold">{i === draft.current && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-now" />}{name}</span>
                    <span className={gaps ? "shrink-0 rounded-corner-plate bg-flag px-2 font-bold" : "shrink-0 text-iron-soft"}>{gaps ? "number missing" : e.sets.length ? `${e.sets.length} ${e.sets.length === 1 ? "set" : "sets"}` : "not started"}</span>
                  </button>
                  {e.sets.length ? null
                    : <Button variant="plain" size="icon" aria-label={`Remove ${name} from today`} className="-mr-3 text-iron-soft" onClick={() => setDraft(removeExercise(draft, i))}><Trash2Icon className="size-6" /></Button>}
                </li>
              );
            })}
          </ul>
        <Button variant="line" wide onClick={() => setPicking("add")}><PlusIcon className="size-6" />Add exercise</Button>
        {total > 0 && !hasGaps && <Button asChild variant="iron" size="big" wide className="mt-3"><Link href="/workout/review">Complete session</Link></Button>}
        {hasGaps && <p className="mt-3 font-semibold">Fill the yellow boxes to complete the session.</p>}
        <Button variant="quiet" wide className="mt-1 text-iron-soft" onClick={() => (total ? setThrowing(true) : setDraft(null))}>{total ? "Throw away this workout" : "Go back"}</Button>
      </section>}

      {!heard && (
        <SpeakOrType inBar listenNow={listenNow} onListening={onListening} purpose="workout" hint="Teen set leg press, 15 reps, 40 kilo" draftKey={`setbolo:words:workout:${userId}`}
          exercises={draft.exercises.map((e) => e.exerciseId)} onText={understand}
          manual={{ label: "Enter it by hand", go: () => (entry ? scrollTo({ top: 0, behavior: "smooth" }) : setPicking("add")) }} />
      )}

      {heard && (
        <HeardSheet
          heard={heard.result} said={heard.said} exercises={exercises} draftKey={`setbolo:words:fix:${userId}`} onText={understand}
          onChange={(result) => setHeard({ ...heard, result })}
          onNewExercise={(e) => setAdded((list) => [...list, e])}
          onClose={() => setHeard(null)}
          onConfirm={() => { setDraft(addHeard(draft, heard.result)); setHeard(null); setNext(null); }}
        />
      )}
      <ExercisePicker open={picking !== "no"} exercises={exercises} last={last} onClose={() => setPicking("no")} onPick={(e) => {
        setAdded((list) => [...list, e]);
        setDraft(picking === "change" ? changeTo(draft, e.id) : goTo(draft, e.id));
        setPicking("no");
        setMissing(false);
        scrollTo({ top: 0 });
      }} />
      <Sheet open={throwing} onClose={() => setThrowing(false)} title="Throw away this workout?" description={`The ${total} ${total === 1 ? "set" : "sets"} you added will be gone.`}>
        <div className="grid gap-2">
          <Button variant="danger" size="big" onClick={() => setDraft(null)}>Throw away</Button>
          <Button variant="line" size="big" onClick={() => setThrowing(false)}>Keep it</Button>
        </div>
      </Sheet>
    </>
  );
}
