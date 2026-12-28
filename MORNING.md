# Good morning

SetBolo runs on this Mac. The whole core flow works, and so do Step B features B1 to B5. B6 is built but switched off.

## 1. Start the app

Open the Terminal app and run these one at a time.

```bash
cd /Users/naytikshah/setbolo
```
```bash
npm run dev
```

Then open **http://localhost:3000** in Chrome. To stop the app, go back to Terminal and press Control + C.

A yellow warning about Node.js 20 may appear later, once you use Supabase. The app still works.

Tip: make the browser window narrow, like a phone.

## 2. Five-minute checklist

1. Create an account with any email and a password of 8 letters or more. It is saved only on this Mac.
2. Fill in your name, your trainer's name and a protein goal, like 120.
3. Tap **Log a set**, then **Start empty workout**. Tap the blue mic, allow it, and say "Teen set leg press, 15 reps, 40 kilo". Tap the red button.
4. Check the numbers. Tap **Add 3 sets**, then **Complete session**, then **Save workout**.
5. Start another workout and choose Leg press. Last time's numbers are already there.
6. Tap **Food**. Say or type "Do roti, ek katori dal, 100 gram paneer". Change a number, then save.
7. On **Today**, see how much protein is left. Under "Listen to today", tap हिन्दी.
8. Tap **Send to trainer**. WhatsApp opens with the message ready. Nothing is sent until you press send.
9. Tap **Food** again. Your last meal is there. One tap saves it again, and Undo removes it.
10. In **Settings** (the gear), create a friend group and turn on supplements.
11. Tap **History**. See the month and this week's averages.
12. Sign out, then tap **Explore with a sample account** to see two weeks of example data.

## 3. What works and what doesn't

**Works** (I used it in a real browser at phone size):
- Everything in Step A: sign-in, voice, typing, review, saving, last time's weights, routines, exercises, meals, goals, trainer message and link, history
- Step B: listen, friend group, weekly recap, supplements, repeat a meal
- The sample account

**Partly works:**
- **Photo suggestions (B6):** built but switched off. Your PRD says to test it on 10 real meals first, and I had none. In one try with a simple drawing of an egg and a tomato, it found only the tomato.
- **Trainer link:** it works, but only on this Mac until the app is online. Your trainer cannot open a "localhost" link.
- **Supabase:** the code is written, but it has never talked to a real Supabase project.

**Doesn't work yet:**
- Using the app on your phone. It has to be online first, because phones allow the mic only on secure (https) pages.

## 4. What I could not test

- Real voices, and a noisy gym
- A real iPhone or Android phone
- A real Supabase project. I tested the database rules in a local copy of Postgres, and the app against a small stand-in server
- Pressing send in WhatsApp. I checked only that the right message and address open
- Real food photos

What I did run: 52 automatic checks of the logic and the database rules, and 17 full browser tests. All pass. They include double tap on Save, refresh, slow internet, lost internet, a refused mic and a failing AI.

## 5. Voice test, sentence by sentence

There was no `voice-tests` folder, so Sarvam's own computer voice said the sentences. **This only proves the steps connect. It does not prove that voice works for a real person in a noisy gym.**

| # | Said | What the app understood | Right? |
|---|---|---|---|
| 1 | Teen set leg press, 15 reps, 40 kilo | Leg press, 3 sets of 15 at 40 kg | Yes |
| 2 | Leg extension, 3 sets of 15, 25, 30 aur 35 kg | 15 at 25, 15 at 30, 15 at 35 kg | Yes |
| 3 | Bench press ka ek set, 12 reps, 50 kilo | 1 set of 12 at 50 kg | Yes |
| 4 | Lat pulldown 4 set, 10 reps, 45 kilo | 4 sets of 10 at 45 kg | Yes |
| 5 | Push-ups, teen set, 20 reps | 3 sets of 20, bodyweight | Yes, after a fix |
| 6 | Dumbbell curl, 10 kilo, 12 reps, 3 set | 3 sets of 12 at 10 kg | Yes |
| 7 | Nahi, 40 nahi, 45 kilo | Changed leg press from 40 to 45 kg | Yes |
| 8 | Do roti, ek katori dal, 100 gram paneer aur dahi | 2 roti, 1 katori dal, 100 g paneer, 1 katori dahi (marked as a guess) | Yes |
| 9 | Ek scoop whey paani ke saath | 1 scoop whey | Yes, after a fix |
| 10 | Subah chaar ande aur do brown bread | 4 boiled eggs, 2 slices of brown bread | Yes |

In the first run, sentence 5 gave 1 set and not 3, and sentence 9 was marked as a guess. I changed the instructions to the AI and ran all ten again. Hearing plus understanding took under 1 second each time.

To test your own voice: record the ten sentences, name them `1.m4a` to `10.m4a`, put them in a folder called `voice-tests` inside the project, then run:

```bash
npm run voice-test
```

## 6. Sarvam calls

About **75** of the 150 you allowed. The list is in `.local-data/sarvam-calls.log`.

## 7. Decisions to check

1. Keep or remove the sample account?
2. The app name, SetBolo. It is in one file: `src/config/app.ts`.
3. "Nahi, 45 kilo" changes **all** sets of the current exercise, not just the last one.
4. A tap on a recent meal saves it straight away, with Undo on the next screen.
5. Photo suggestions stay off until you test them.

The full list is in [DECISIONS.md](DECISIONS.md).

## 8. Put it online

Do these in order. Names of buttons may be a little different on the websites. **Never paste a key into a chat, a screenshot or GitHub.**

### A. Supabase (accounts and data)

1. Go to https://supabase.com and create a free account.
2. Click **New project**. Choose a name, a strong database password, and the region Mumbai.
3. Wait until the project is ready.
4. On this Mac, copy the database setup:
   ```bash
   pbcopy < /Users/naytikshah/setbolo/supabase/setup-all.sql
   ```
5. In Supabase, open **SQL Editor**, paste, and click **Run**. Supabase may warn you about the script; that is expected in a new, empty project. It should say "Success". Run it only once.
6. Open **Authentication**, then the sign-in settings. Turn **on** "Allow anonymous sign-ins" (for the sample account). Under **Email**, turn **off** "Confirm email".
7. Open **Authentication**, then **Rate Limits**. Raise the limits for sign-ups and anonymous users. All visitors reach Supabase through your server, so they share one limit.
8. Open **Project Settings**, then **API Keys**. You need three values. Some projects use new names for the keys:

   | In Supabase | Goes to |
   |---|---|
   | Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
   | Publishable key (old name: anon) | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
   | Secret key (old name: service_role) | `SUPABASE_SERVICE_ROLE_KEY` |

9. Open your settings file:
   ```bash
   open -e /Users/naytikshah/setbolo/.env.local
   ```
10. Your Sarvam key is already there. Leave it. Add three new lines under it, with your values after the `=`:
    ```
    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_ANON_KEY=
    SUPABASE_SERVICE_ROLE_KEY=
    ```
11. Save, stop the app with Control + C, and run `npm run dev` again. It now uses Supabase by itself. Accounts you made on this Mac are not copied over, so create a new one.
12. In Supabase, open **Table Editor**, then **profiles**. You should see one row.

### B. GitHub (your code)

1. Go to https://github.com, sign in, and click **New repository**. Name it `setbolo`. Do not add a README there. Choose **Private** for now: git saves your email address with every commit, so in a public project anyone can see it. Decide before you make it public.
2. Check that your key file is ignored. This must print `.env.local`:
   ```bash
   cd /Users/naytikshah/setbolo && git check-ignore .env.local
   ```
3. GitHub shows two commands under "push an existing repository": `git remote add …` and `git push …`. Run both in Terminal.
4. Look at the files on GitHub. `.env.local` must **not** be there.

### C. Vercel (the live link)

1. Go to https://vercel.com and sign in with GitHub.
2. Click **Add New**, then **Project**, and choose `setbolo`.
3. Before you deploy, open **Environment Variables** and add these four, with the same values as in `.env.local`:
   `SARVAM_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
4. Click **Deploy**. When it is done, open the link on your phone.
5. In Supabase, open **Authentication**, then **URL Configuration**, and put your live link in **Site URL**.
6. If you change a value in Vercel later, deploy again. Changes do not reach the live app by themselves.

## 9. The top 3 things to do next

1. **Test your real voice.** Run the ten sentences in the gym. Everything depends on this.
2. **Set up Supabase, then Vercel,** so it works on your phone and your trainer can open the links.
3. **Use it for one real workout and one real day of food.** Write down every moment that annoyed you.
