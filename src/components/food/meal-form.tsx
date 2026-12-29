"use client";

/* eslint-disable @next/next/no-img-element -- photos are private, short-lived links or local previews */
import { CameraIcon, CheckIcon, ImageIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { z } from "zod";
import { deleteMeal, saveMeal } from "@/app/actions";
import { InBar, MicButton } from "@/components/app/mic-button";
import { SpeakOrType } from "@/components/app/speak-or-type";
import { useSpeakNow } from "@/components/app/use-speak-now";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { CallFailed, callApi, trySave, useDraft } from "@/lib/client";
import { isCounted, MEAL_KINDS, MEAL_LABEL, totals, type FoodItem, type Meal, type MealKind } from "@/lib/logic/food";
import { dataUrlToBlob, shrinkPhoto } from "@/lib/photo";
import { cn } from "@/lib/utils";
import { ItemRow } from "./item-row";
import { PhotoSuggest } from "./photo-suggest";
import { RepeatMeal } from "./repeat-meal";

const draftSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MEAL_KINDS).nullable(), // null = follow the clock
  eatenAt: z.string().nullable(), // null = when it is saved
  note: z.string(),
  photo: z.string().nullable(), // a small photo that is not sent yet
  photoId: z.uuid(),
  photoPath: z.string().nullable(), // a photo that is already stored
  items: z.array(z.object({
    name: z.string(), amount: z.number().nullable(), unit: z.string(), grams: z.number().nullable(), protein_g: z.number().nullable(), carbs_g: z.number().nullish(), fat_g: z.number().nullish(), from_table: z.boolean().optional(),
    calories: z.number().nullable(), source: z.enum(["estimated", "corrected"]), assumed: z.boolean(),
  })),
});
export type MealDraft = z.infer<typeof draftSchema>;

const blank = (): MealDraft => ({ id: crypto.randomUUID(), kind: null, eatenAt: null, note: "", photo: null, photoId: crypto.randomUUID(), photoPath: null, items: [] });
const fromMeal = (m: Meal): MealDraft => ({ ...blank(), id: m.id, kind: m.kind, eatenAt: new Date(m.eaten_at).toISOString(), note: m.note, photoPath: m.photo_path, items: m.items });

export function MealForm({ userId, kindNow, meal, photoUrl, backTo, repeat, suggest }: {
  userId: string; kindNow: MealKind; meal?: Meal; photoUrl?: string | null; backTo?: string; repeat?: { recent: Meal[]; yesterday: Meal[] }; suggest?: boolean;
}) {
  const [stored, setStored, ready] = useDraft<MealDraft>(`setbolo:meal:${meal?.id ?? "new"}:${userId}`, (v) => draftSchema.safeParse(v).data ?? null);
  const [start] = useState(() => (meal ? fromMeal(meal) : null));
  const [fresh, setFresh] = useState<MealDraft | null>(null);
  const [saved, setSaved] = useState<{ words: string; undo?: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removed, setRemoved] = useState(0); // counts removals, so the rows below do not mix up which one is open
  const [busy, startSaving] = useTransition();
  const sending = useRef(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { speakNow, ask, done } = useSpeakNow();
  const onListening = useCallback(() => { setSaved(null); done(); }, [done]);

  const draft = stored ?? start ?? fresh;
  const change = (part: Partial<MealDraft>) => {
    const base = stored ?? start ?? fresh ?? blank();
    setStored({ ...base, ...part });
    setProblem(null);
  };
  const items = draft?.items ?? [];
  const kind = draft?.kind ?? kindNow;
  const sum = totals(items);
  const photo = draft?.photo ?? (draft?.photoPath ? photoUrl : null);
  const hasSomething = items.length > 0 || Boolean(photo) || Boolean(draft?.note);

  const addPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoProblem(null);
    try {
      change({ photo: await shrinkPhoto(file), photoId: crypto.randomUUID() });
    } catch {
      setPhotoProblem("That photo could not be opened. Try another one, or log the meal without a photo.");
    }
  };

  const understand = async (text: string) => {
    const { items: found } = await callApi<{ items: FoodItem[] }>("/api/ai/parse-meal", { text });
    if (!found.length) throw new CallFailed("empty", "I did not find a food in that. Say it like “Do roti, ek katori dal”.");
    const base = stored ?? start ?? fresh ?? blank();
    setStored({ ...base, items: [...base.items, ...found], note: [base.note, text].filter(Boolean).join(", ").slice(0, 1000) });
  };

  const addByHand = () => change({ items: [...items, { name: "", amount: 1, unit: "", grams: null, protein_g: null, calories: null, source: "corrected", assumed: false }] });

  const save = () => {
    if (sending.current) return; // second tap of a double tap
    if (!draft || !hasSomething) return setProblem("Add a photo or at least one food first.");
    if (items.some((i) => !i.name.trim())) return setProblem("Give every food a name, or remove it.");
    sending.current = true;
    setProblem(null);
    startSaving(async () => {
      try {
        let path = draft.photoPath;
        if (draft.photo) {
          const form = new FormData();
          form.set("file", dataUrlToBlob(draft.photo), "meal.jpg");
          form.set("id", draft.photoId);
          path = (await callApi<{ path: string }>("/api/photos", form, 60)).path;
        }
        const result = await trySave(() => saveMeal({
          id: draft.id, kind, note: draft.note, photo_path: path, items,
          eaten_at: draft.eatenAt ?? new Date().toISOString(),
        }));
        if (!result.ok) return setProblem(result.message);
        setStored(null);
        if (backTo) return router.push(backTo);
        setFresh(blank());
        setSaved({ words: isCounted({ items }) ? `${MEAL_LABEL[kind]} saved, about ${Math.round(sum.protein)} g protein.` : `${MEAL_LABEL[kind]} saved. It is not counted yet.` });
        scrollTo({ top: 0 });
        router.refresh();
      } catch (error) {
        setProblem(`${error instanceof CallFailed ? error.message : "That did not work."} Your meal is still here. Try again.`);
      } finally {
        sending.current = false;
      }
    });
  };

  // One tap on an old meal: the same foods are saved again as a new meal. No AI is used.
  const again = (id: string, foods: FoodItem[]) => {
    if (sending.current) return;
    sending.current = true;
    setProblem(null);
    startSaving(async () => {
      const result = await trySave(() => saveMeal({ id, kind, note: "", photo_path: null, items: foods, eaten_at: new Date().toISOString() }));
      sending.current = false;
      if (!result.ok) return setProblem(result.message);
      setStored(null);
      setFresh(blank());
      setSaved({ words: `${MEAL_LABEL[kind]} saved, about ${Math.round(totals(foods).protein)} g protein.`, undo: id });
      scrollTo({ top: 0 });
      router.refresh();
    });
  };
  const undo = (id: string) => startSaving(async () => {
    const result = await trySave(() => deleteMeal(id));
    if (!result.ok) return setProblem(result.message.startsWith("Not saved") ? "Not removed: the internet dropped. Try again." : result.message);
    setSaved(null);
    router.refresh();
  });

  if (!ready) return <div role="status" className="px-5 text-title font-bold text-iron-soft">Opening</div>;

  if (saved && !speakNow)
    return (
      <section className="mat">
        <span className="grid size-16 place-items-center rounded-full bg-plate text-iron"><CheckIcon className="size-9" /></span>
        <p role="status" className="mt-4 text-title font-bold">{saved.words}</p>
        <Button asChild size="big" wide className="mt-5"><Link href="/today">Go to home page</Link></Button>
        {problem && <Notice className="mt-3">{problem}</Notice>}
        {saved.undo && <Button variant="line" wide className="mt-2" disabled={busy} onClick={() => undo(saved.undo!)}>{busy ? "Removing" : "Undo"}</Button>}
        <Button variant="quiet" wide className="mt-2" onClick={() => { setProblem(null); setSaved(null); }}>Log another meal</Button>
        <InBar><MicButton label="Say a meal" onClick={() => { setProblem(null); ask(); }} /></InBar>
      </section>
    );

  return (
    <>
      <div role="radiogroup" aria-label="Which meal" className="mx-edge mb-gap grid grid-cols-4 gap-1.5">
        {MEAL_KINDS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => change({ kind: k })}
            className={cn("min-h-tap rounded-corner text-center font-bold", kind === k ? "bg-iron text-on-colour" : "bg-mat")}>
            {MEAL_LABEL[k]}
          </button>
        ))}
      </div>
      <section className="mat p-3">
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(e) => { void addPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={gallery} type="file" accept="image/*" hidden aria-label="Choose a photo" onChange={(e) => { void addPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        {photo ? (
          <div className="flex gap-3.5">
            <img src={photo} alt="Your meal" className="size-26 shrink-0 rounded-corner bg-lift-wash object-contain" />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="text-small text-iron-soft">{draft?.note ? "You said" : "Your photo"}</p>
              {draft?.note && <p className="font-bold break-words">“{draft.note}”</p>}
              <div className="mt-auto -mb-2 flex flex-wrap gap-x-4">
                <button type="button" className="flex min-h-tap items-center gap-2 font-bold text-lift" onClick={() => gallery.current?.click()}><CameraIcon aria-hidden className="size-5" />Change photo</button>
                <button type="button" aria-label="Remove photo" className="min-h-tap font-bold text-iron-soft" onClick={() => change({ photo: null, photoPath: null })}>Remove</button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {draft?.note && <div className="mb-3 px-2 pt-1"><p className="text-small text-iron-soft">You said</p><p className="font-bold break-words">“{draft.note}”</p></div>}
            <div className="grid grid-cols-2 gap-gap">
              <Button variant="line" onClick={() => camera.current?.click()}><CameraIcon className="size-6" />Take photo</Button>
              <Button variant="line" onClick={() => gallery.current?.click()}><ImageIcon className="size-6" />Gallery</Button>
            </div>
          </>
        )}
        {suggest && draft?.photo && !items.length && <PhotoSuggest key={draft.photoId} photo={draft.photo} onConfirm={understand} />}
        {photoProblem && <Notice className="mt-3">{photoProblem}</Notice>}
      </section>

      {!hasSomething && repeat && <RepeatMeal kind={kind} repeat={repeat} busy={busy} problem={problem} onPick={again} />}

      {items.length > 0 && (
        <section className="deep-card mt-gap flex items-end justify-between gap-3" aria-label="This meal">
          <p className="flex items-end gap-2.5"><span className="plate-number pt-2 text-[4.75rem] leading-[0.74]">{Math.round(sum.protein)}</span> <span className="-mb-1 font-bold">g protein</span></p>
          <p className="-mb-1 text-right"><b>{Math.round(sum.calories).toLocaleString("en-IN")}</b> calories</p>
        </section>
      )}
      {(hasSomething || meal) && (
        <section className="mat mt-gap">
          {items.length > 0 ? (
            <>
              <ul className="-mt-3 divide-y">
                {items.map((item, i) => (
                  <ItemRow key={`${i}-${removed}`} item={item} onChange={(next) => change({ items: items.map((x, j) => (j === i ? next : x)) })} onRemove={() => { setRemoved(removed + 1); change({ items: items.filter((_, j) => j !== i) }); }} />
                ))}
              </ul>
              <p className="pt-1 text-small text-iron-soft">These numbers are estimates. Tap the pencil to correct one.</p>
            </>
          ) : (
            <>
              <h2 className="text-title">Not counted yet</h2>
              <p className="mt-1 text-iron-soft">You can save it like this and add the foods later. It will not count as zero.</p>
            </>
          )}
          <Button variant="line" wide className="mt-4" onClick={addByHand}><PlusIcon className="size-6" />Add a food by hand</Button>
          {problem && <Notice className="mt-3">{problem}</Notice>}
          <Button size="big" wide className="mt-3" disabled={busy} onClick={save}>{busy ? "Saving" : meal ? "Save changes" : `Save ${MEAL_LABEL[kind].toLowerCase()}`}</Button>
          {!meal && <Button variant="quiet" wide className="mt-1 -mb-2 text-iron-soft" disabled={busy} onClick={() => { setStored(null); setFresh(blank()); setProblem(null); }}>Start over</Button>}
        </section>
      )}
      {!hasSomething && !meal && (
        <div className="mx-edge mt-gap"><Button variant="line" wide onClick={addByHand}><PlusIcon className="size-6" />Add a food by hand</Button></div>
      )}

      {meal && (
        <>
          <div className="mx-edge mt-3"><Button variant="quiet" wide className="text-live" onClick={() => setDeleting(true)}>Delete this meal</Button></div>
          <Sheet open={deleting} onClose={() => setDeleting(false)} title="Delete this meal?" description="Its photo is deleted too. This cannot be undone.">
            <div className="grid gap-2">
              <Button variant="danger" size="big" disabled={busy} onClick={() => startSaving(async () => {
                const result = await trySave(() => deleteMeal(meal.id));
                if (!result.ok) { setDeleting(false); return setProblem(result.message); }
                setStored(null);
                router.push(backTo ?? "/today");
              })}>{busy ? "Deleting" : "Delete meal"}</Button>
              <Button variant="line" size="big" onClick={() => setDeleting(false)}>Keep it</Button>
            </div>
          </Sheet>
        </>
      )}

      {/* Last on purpose: it leaves room, so nothing above is hidden behind it. */}
      <SpeakOrType inBar listenNow={speakNow} onListening={onListening} purpose="meal" hint="Do roti, ek katori dal, 100 gram paneer" draftKey={`setbolo:words:meal:${meal?.id ?? "new"}:${userId}`}
        onText={understand} manual={{ label: "Enter it by hand", go: addByHand }} />
    </>
  );
}
