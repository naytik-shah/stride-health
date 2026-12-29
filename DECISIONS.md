# Decisions made while you were asleep

The ones marked **check** are worth a look from you. All of them can be changed.

## Product
- **check** Sample account is in. To remove it, delete `src/app/api/sample`, `src/components/app/sample-link.tsx`, and the `SampleLink` lines in `src/app/welcome/page.tsx`.
- **check** Photo suggestions (B6) are built but switched off. The PRD wants a test on 10 real meals first, and I had no real photos.
- **check** The recap says "4 last week" when you have fewer workouts so far this week, and not "3 less than last week". On a Monday that would read like a scolding.
- **check** Voice corrections replace the sets of the current exercise. "Nahi, 45 kilo" changes all its sets.
- Meals have a type: breakfast, lunch, snack or dinner. The app guesses it from the clock and you can change it. The WhatsApp message in the PRD needs it.
- You can edit and delete saved meals, and delete saved workouts. Without this, "not counted yet" photos and mistakes could never be fixed.
- An unfinished workout or meal stays on that phone only, until you save it. A refresh loses nothing. It also stays after signing out.
- Routines hold exercises and their order. Weights come from last time, not from the routine.
- Weeks run Monday to Sunday. Averages count only days that have a counted meal, and today counts even if the day is not over.
- One friend group per person. Leaving removes your finished workouts from it.
- Recent meals: one tap saves the meal straight away as the meal type chosen at the top. The next screen has Undo.
- Plank is not in the exercise list, because it is counted in seconds and the app counts reps.
- "Download my data" gives one JSON file. The photos themselves are not in it.

## Trainer links
- Every tap on "Send to trainer" makes a new link for one day. It closes after 7 days, or when you tap "Stop all links" in Settings.
- The database stores only a scrambled form of the code, so nobody can read working links out of it.

## AI
- One spoken log uses 2 AI calls: one to hear, one to understand. The daily limits count both and start again at midnight India time.
- Foods you corrected are remembered. A meal made only of remembered foods uses no AI at all.
- The spoken summary is written by a plain template, not by AI, so it cannot invent anything.
- "Thinking" mode of the model is off. Answers come in about half a second.

## Technical
- The local version uses PGlite, a small Postgres database inside the project. It runs the same SQL files and the same security rules as Supabase will.
- Supabase is used when all three of its keys exist. If only some exist, the app says which are missing. The local version refuses to run in production.
- Next.js page caching (cacheComponents) is off, because every page is personal.
- Supabase's package crashes on Node 20 because of a live updates feature we do not use. `src/lib/data/supabase-options.ts` switches that part off.
- Time zone comes from the phone when the account is set up. The default is Asia/Kolkata.
- The Sarvam skills were installed but are not in git. `skills-lock.json` records them.
- Online, the server runs in Dublin (`vercel.json`), because the Supabase project is in Ireland. Keeping them close makes every page faster.

## Design
- The idea is a gym floor: grey floor, white mats, and the colours of competition plates used as signals. Blue is lifting, green is food, yellow needs attention, red means the mic is live or something gets deleted.
- Font: Anek Latin and Anek Devanagari. Free, Indian-made, and the two scripts match.
- All colours, sizes and fonts are in `src/app/theme.css`, ready for your references.

## Food table, exercises, streaks and friends
- One new migration (`20261229000600_more.sql`) holds everything the database needed: carbs and fat, 88 more exercises, and a function that gives a group its names and workout times.
- Exercise photos, muscles and steps live in the code, not in the database.
- A friend's streak counts only workouts finished after they joined the group, because the group never sees earlier ones. It can be lower than the streak on their own home page.
- The heaviest set counts as a best. Bodyweight sets have no weight, so they never do.

## New design (branch new-design, 29 Dec 2026)
- The look follows design/DESIGN.md. Colours, type and spacing are all in `src/app/theme.css`.
- Hidden for now, not deleted: carbs, fat, streak, personal bests, badges, exercise photos and exercise steps. Carbs and fat are still saved. The code waits in `components/app/progress.tsx`, `components/workout/exercise-details.tsx` and `numbersLine` in `lib/logic/food.ts`.
- One mic: it lives in the bottom bar. `SpeakOrType` with `inBar` puts its own mic there, so there are never two.
- `?speak=1` means "start listening". It is taken out of the address at once, so a refresh does not listen again.
- Friends has no tab any more (the design has 4 tabs). It opens from the bottom of Today and from Settings.
