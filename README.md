# Guest Ledger

A community-maintained guest list site with photo uploads, a
confirmation/vouching system, and Twitter-Community-Notes-style public
flagging, built with Next.js + Supabase.

- Anyone can add a guest (name, category, optional note + photo).
- Every new guest starts **Unconfirmed**.
- Once **3 different visitors** click "Confirm this guest," it flips to
  **✓ Confirmed**. This is enforced server-side (one vote per browser via
  a unique database constraint), so it can't be gamed by refreshing or
  clicking repeatedly.
- Anyone can also **Flag** a guest they think is wrong — picking a reason
  (wasn't at the wedding, duplicate, wrong info, other) and an optional
  note. Once **3 different visitors** flag the same guest, it's marked
  **⚠ Disputed** for everyone, and the reasons/notes behind the flags are
  shown publicly underneath — the actual "community notes" people see.
  Disputed takes visual priority over Confirmed, since a guest can
  technically be both.
- Everything updates live — if someone else adds, confirms, or flags a
  guest, you'll see it without refreshing.

This costs $0 to run at this scale on Supabase's free tier + Vercel's
free tier.

---

## 1. Create your Supabase project

1. Go to [supabase.com](https://supabase.com) and create a free account
   and a new project. Pick any name/region; save the database password
   somewhere (you likely won't need it again for this project).
2. Once the project is ready, open **SQL Editor** in the left sidebar.
3. Click **New query**, paste in the entire contents of
   [`supabase/schema.sql`](./supabase/schema.sql) from this repo, and
   click **Run**.
   - This creates the `guests`, `confirmations`, and `flags` tables,
     sets up the security rules, creates the `confirm_guest` and
     `flag_guest` functions that safely handle vote-counting, creates
     the public `flag_notes` view (so flag reasons are visible without
     ever exposing who voted), and creates a public `guest-photos`
     storage bucket for uploaded images.
   - **Already deployed the earlier version without flagging?** Run
     [`supabase/002_add_flags.sql`](./supabase/002_add_flags.sql)
     instead — it only adds what's new, without touching your existing
     data.
4. Go to **Project Settings -> API**. You'll need two values from here
   in the next step:
   - **Project URL**
   - **anon public** key (NOT the `service_role` secret key — never put
     that one in frontend code)

## 2. Configure the app

1. Install dependencies:
   ```
   npm install
   ```
2. Copy the example env file and fill in your values:
   ```
   cp .env.local.example .env.local
   ```
   Then edit `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```
3. Run it locally:
   ```
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) — you should see
   an empty ledger ready for guests. Try adding one with a photo, then
   open the site in a private/incognito window and confirm it — do that
   three times (three different browser profiles, or clear
   localStorage's `guest-ledger-voter-token` between attempts) to watch
   a guest flip to Confirmed.

## 3. Deploy it for real

The easiest path is [Vercel](https://vercel.com) (made by the creators
of Next.js, generous free tier):

1. Push this project to a GitHub repo.
2. Go to vercel.com -> **New Project** -> import that repo.
3. In the project's **Environment Variables** settings, add the same two
   variables from your `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy**. You'll get a live URL (e.g.
   `guest-ledger.vercel.app`) within a minute or two. You can attach a
   custom domain later in the Vercel dashboard if you want one.

That's it — the site is now live and anyone can visit, add guests,
upload photos, and confirm entries.

---

## Adjusting the rules

- **Confirmation threshold**: open `lib/constants.js` and change
  `CONFIRM_THRESHOLD` (currently `3`). You'll also want to update the
  same number inside the `confirm_guest` SQL function in
  `supabase/schema.sql` (`>= 3`) and re-run that section in the SQL
  Editor.
- **Dispute threshold**: same idea — `DISPUTE_THRESHOLD` in
  `lib/constants.js` is currently just a client-side display cutoff
  (`guest.flags >= DISPUTE_THRESHOLD`), so changing it only requires
  editing that one constant, no SQL changes needed.
- **Flag reasons**: edit the `FLAG_REASONS` array in
  `lib/constants.js`. If you add or rename a reason, also update the
  `check (reason in (...))` constraint on the `flags` table so the
  database accepts the new values.
- **Categories**: edit the `CATEGORIES` array in `lib/constants.js`.
- **Image size limit**: `MAX_IMAGE_BYTES` in `lib/constants.js` (default
  5MB).

## Notes on abuse prevention

This setup stops the most common problems cheaply:

- **Duplicate voting**: a random token is stored in the visitor's
  browser (`localStorage`) and enforced as a database-level unique
  constraint per guest — not just a client-side check.
- **Duplicate guests**: the app blocks adding a name that's already on
  the list (case-insensitive).
- **Runaway image sizes**: capped at 5MB client-side.

What this setup does **not** stop on its own, since it has no login
system:

- A determined person could clear their browser storage or use a
  different browser/device to vote again. If this becomes a real
  problem, the natural next step is adding lightweight auth (Supabase
  supports magic-link email login, X/Twitter OAuth, etc.) and keying
  votes off the logged-in user instead of a local token.
- Someone could still add a fabricated name — the confirmation system
  makes that visible (it'll sit at "Unconfirmed") rather than
  preventing the submission outright. You could add a moderation queue
  (an `is_approved` column, hidden from public view until an admin
  flips it) if you want to review new entries before they're public.
