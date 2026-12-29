# stride.health: rules for Claude Code

Re-read this file before starting each new feature. Source of truth: PRD.md, except where the overnight
message (summarised here) disagrees. The overnight message wins.

## Goal
Run the app on this Mac and use the whole core flow: sign in, speak or type a set, review, save, see last
time's weights, log a meal, see protein left, open WhatsApp with a ready summary. Then Step B in order.
A smaller app that really works beats a big half-broken one.

## Working style
- The user is asleep. Don't stop to ask. Unclear? Choose the simplest sensible option, write it in DECISIONS.md, continue.
- Update PROGRESS.md after each feature (not started / working / partly working / blocked). Commit after each working feature.
- Stuck after three real attempts: write it down, make the simplest working version, move on.
- User is new to JavaScript: explain things in very simple words.

## Allowed
- Create/edit files in this folder only. npm packages the project needs, from the official registry.
- npx create-next-app, npx shadcn, npx skills add sarvamai/skills, npx playwright install chromium.
- Local dev server, builds, tests, local git commits.
- Sarvam API with the key in .env.local: at most 150 calls in total for the night. Count them in .local-data/sarvam-calls.log.
- If one of these is blocked: don't work around it. Write it down, use a safe alternative, continue.

## Never
- Never push to GitHub, deploy, or create any online account. Never buy anything or start a plan/trial.
- Never change or delete anything outside this folder.
- Never print, log, commit or show any key. Never send the Sarvam key to the browser (no NEXT_PUBLIC_ on it or the service role key).
- Never add features that are not in PRD.md.
- Never pretend: no fake AI results shown as real; never say something works unless it was run.

## Architecture
- All data access and sign-in behind one small set of functions (src/lib/data). Two versions: Supabase, and local
  development (saves on this Mac). Supabase is used automatically when its keys exist. Local must never run in production.
- Supabase setup as SQL migrations with row-level security and a private photo bucket. Tested locally with PGlite; else marked untested.
- AI behind: transcribe, parseWorkout, parseMeal, speak, suggestFoods (src/lib/ai). Rest of the app doesn't know the provider.
  Model names in env. Replies checked with Zod; retry once; then manual entry. AI suggests, user confirms.
- App name lives in one config file (src/config/app.ts). All colours, fonts, spacing in one theme file (src/app/theme.css).
- Times stored in UTC; "today" worked out in the user's time zone, default Asia/Kolkata.
- Don't store voice recordings. Daily AI limits from env; typing by hand must still work when a limit is reached.
- Sample account must be removable by deleting its link and its one server route.

## Design
- 390 px wide phone first. One hand, sweaty fingers: large buttons (48 px+), large numbers, strong contrast, little typing.
- Clear states: listening, thinking, saved, failed. Every screen: loading, useful empty state, error state with a way on.
- Not generic AI look: no purple gradients, glass cards, emoji icons, rows of identical cards, marketing text, decorative charts.
- Free, open-source tools only. No guilt or shame about food. Protein and calories are always labelled estimates.

## Test after each main feature
- Type check, lint, production build. Playwright at phone size, whole flow. Take screenshots, look at them, fix ugly things.
- Also: empty input, wrong input, mic refused, AI failure, slow connection, double tap on Save, page refresh.
- Unit tests: AI reply checking, prefilled weights, protein left, weekly numbers, Asia/Kolkata day boundaries, expired trainer links.
- Before finishing: review as a strict senior engineer (bugs, exposed keys, cross-user data, broken flows) and fix.

## Build order
1 setup/theme/nav/data/sign-in · 2 speech+parsing · 3 workouts A2-A8 (typing first) · 4 meals+goals A9-A10 · 5 summary, link, history A11-A12
· 6 sample account · 7 full Step A test · 8 Step B: B1 listen, B2 group, B3 recap, B4 supplements, B5 repeat meal · 9 B6 only if all else works.
Finish with MORNING.md, README.md, .env.example.
