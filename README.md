# stride.health

A gym and food logbook you talk to. Say "Teen set leg press, 15 reps, 40 kilo" or "Do roti, ek katori dal", check what it understood, and save. Next time, your last weights are already filled in. At the end of the day, one tap opens WhatsApp with a clean summary for your trainer.

**Who it is for:** people in India who train with a personal trainer and today send photos and messages all day on WhatsApp.

- Live link: https://stride-health-two.vercel.app
- Demo video: *coming soon*

| Today | Speak a set | Log a meal | History |
|---|---|---|---|
| ![Today screen](screenshots/today.png) | ![Speaking a set](screenshots/speak-a-set.png) | ![Logging a meal](screenshots/log-a-meal.png) | ![History](screenshots/history.png) |

## What it does

- Log sets by voice, by typing or with big plus and minus buttons, and see last time's weights
- Routines like "Leg day"
- Log meals with voice, typing or a photo, and see how much protein is left today
- Send the day to your trainer on WhatsApp, with a private link that closes after 7 days
- History, weekly recap, a friend group that only sees who finished a workout, supplements, and one-tap repeat meals
- Listen to your day in Hindi or English

The AI only suggests. You check every number before it is saved, and everything can also be entered by hand.

## Where Sarvam is used, and why

| Product | Where | Why |
|---|---|---|
| Saaras v4 (speech to text) | The mic, for sets and meals | Understands mixed Hindi and English, and accepts a list of gym and food words to listen for |
| Sarvam 105B (chat) | Turns the words into sets, or into foods with estimates | Understands Hinglish and answers in a strict format the app can check |
| Bulbul v4 flash (text to speech) | "Listen to today" | Natural Hindi and English voices. The sound is saved, so replaying is free |
| Gemma 4, hosted by Sarvam | Food names from a photo | Built, but switched off until it is tested on 10 real meals |

All Sarvam code is in `src/lib/ai/sarvam.ts`. The key stays on the server.

## Set it up

You need [Node.js](https://nodejs.org) 20 or newer (22 is better).

1. Install the packages:
   ```bash
   npm install
   ```
2. Copy the settings file, then put your Sarvam key in `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000

Without Supabase keys the app saves its data in the `.local-data` folder on your computer. That is for development only.

**With Supabase:** create a project, run `supabase/setup-all.sql` once in its SQL Editor, turn on anonymous sign-ins, turn off "Confirm email", and add the three Supabase values to `.env.local`. Small steps are in [MORNING.md](MORNING.md).

## Checks

```bash
npm run typecheck
```
```bash
npm run lint
```
```bash
npm test
```
```bash
npm run test:e2e
```

The browser tests need `npx playwright install chromium` once. No test uses Sarvam credits, except these on purpose: `npm run voice-test` (about 20 calls), `npm run photo-test` (one per photo) and `node scripts/real-run.mjs` (about 6).

## How it is built

- Next.js, TypeScript, Tailwind, Supabase
- `src/app`: screens and server routes. `src/components`: the parts of the screens
- `src/lib/data`: all data and sign-in. `src/lib/ai`: all AI. `src/lib/logic`: the sums and rules
- `src/config/app.ts`: the app name. `src/app/theme.css`: colours, fonts and spacing
- `supabase/migrations`: tables and security rules. Everyone can reach only their own rows

## Credits

- Exercise photos, muscles and equipment: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by yuhonas, public domain.
- Food values: [USDA FoodData Central](https://fdc.nal.usda.gov) (FNDDS 2021-2023 and SR Legacy). Each row in `src/lib/logic/food-table.ts` names its source.

## Honest limits

- Protein and calories are estimates by an AI model. They are not medical or diet advice.
- Voice was tested only with a computer-made voice, not yet with people in a noisy gym.
- It needs internet to save. An unfinished workout stays on the phone until then.
- You press send in WhatsApp yourself.

## Planned next

- Test with real voices in a real gym, on Android and iPhone
- Test photo suggestions on real meals
- Find out whether trainers really read the summaries
