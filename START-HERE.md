# START HERE — Launching Your Guest Ledger Site

This is a complete, click-by-click guide. No coding or command-line
experience needed. It uses three free services:

- **GitHub** — stores your project's files
- **Supabase** — the database (stores guests, photos, confirmations, flags)
- **Vercel** — puts your site on the internet at a real URL

Total time: about 20-30 minutes. Total cost: $0.

Do the steps in order — each one builds on the last.

---

## Before you start

Open this folder on your computer (the one this file is in — it's
called `guest-ledger-site`). You'll be uploading its contents in Part 2,
so just know where it is.

---

## Part 1 — Create your three free accounts

Skip any of these if you already have an account.

1. Go to **github.com** and click **Sign up**. Follow the prompts
   (email, password, username).
2. Go to **supabase.com** and click **Start your project**. You can
   sign up with your GitHub account to save a step — click "Continue
   with GitHub."
3. Go to **vercel.com** and click **Sign Up**. Again, choose
   "Continue with GitHub" so it's linked to the same account.

Keep all three logged in — you'll bounce between them.

---

## Part 2 — Put your project on GitHub

This just means putting your files in a place Vercel can find them.

1. Go to **github.com** and log in.
2. Click the **+** icon in the top-right corner, then click
   **New repository**.
3. Under "Repository name," type: `guest-ledger`
4. Leave everything else as-is (keep it **Public** or **Private**,
   your choice — either works fine).
5. Click the green **Create repository** button.
6. On the next page, look for a link that says **uploading an existing
   file** (it's in the paragraph of text under the quick-setup
   instructions). Click it.
7. You'll see a box that says "Drag files here to add them to your
   repository." Open the `guest-ledger-site` folder on your computer,
   select **everything inside it** (all the files and folders — select
   all with Ctrl+A on Windows or Cmd+A on Mac), and drag the whole
   selection into that box.
   - Make sure you're dragging what's *inside* the `guest-ledger-site`
     folder, not the folder itself.
   - This can take a minute if it includes many files — that's normal.
8. Once everything has finished uploading (you'll see a list of files
   appear), scroll down and click the green **Commit changes** button
   at the bottom.

Your project is now on GitHub. You can leave this tab open or close it
— you won't need to touch GitHub again after this.

> **If drag-and-drop doesn't work:** some browsers don't support
> dragging a folder with subfolders inside it. If that happens, install
> **GitHub Desktop** (desktop.github.com) instead — it's a free app
> where you just click "Add local repository," pick the
> `guest-ledger-site` folder, and click "Publish repository." Either
> method gets you to the same place.

---

## Part 3 — Set up the database (Supabase)

1. Go to **supabase.com** and log in.
2. Click **New project**.
3. Fill in:
   - **Name**: anything, e.g. `guest-ledger`
   - **Database Password**: click "Generate a password" and then
     **copy it somewhere safe** (a notes app is fine). You probably
     won't need it again for this project, but it's good practice to
     save it.
   - **Region**: pick whichever is closest to you.
4. Click **Create new project**. It takes 1-2 minutes to set up — you'll
   see a progress screen.
5. Once it's ready, look at the left-hand sidebar and click the icon
   that looks like a terminal/database symbol labeled **SQL Editor**.
6. Click **New query** (usually a button top-left or a "+").
7. Now go back to your `guest-ledger-site` folder on your computer,
   open the file `supabase/schema.sql` in any text editor (Notepad,
   TextEdit, VS Code — anything that opens a `.sql` file as plain
   text), and **select everything and copy it** (Ctrl+A then Ctrl+C, or
   Cmd+A then Cmd+C on Mac).
8. Click into the empty query box on the Supabase page and **paste**
   (Ctrl+V / Cmd+V).
9. Click the **Run** button (or press Ctrl+Enter / Cmd+Enter).
10. You should see a green success message at the bottom. If you see a
    red error instead, double-check you copied the *entire* file,
    starting from the very first line (`-- ======...`) to the very
    last line.

Your database, photo storage, and voting rules are now fully set up.

---

## Part 4 — Get your two secret-ish keys

1. Still in Supabase, click the gear icon in the left sidebar labeled
   **Project Settings**.
2. Click **API** in the settings menu.
3. You'll see a page with a few values. You need exactly two of them:
   - **Project URL** — looks like `https://abcdefgh.supabase.co`
   - **anon public** key — a long string of letters and numbers, under
     a section usually called "Project API keys"
4. Keep this tab open — you'll copy-paste these into Vercel in the next
   part.

> Do **not** use the key labeled `service_role` / "secret" anywhere in
> this project — that one has full admin power and should never be
> shared or pasted into a frontend site. You only need the `anon
> public` one.

---

## Part 5 — Deploy the site (Vercel)

1. Go to **vercel.com** and log in.
2. Click **Add New...** (top right) → **Project**.
3. You'll see a list of your GitHub repositories. Find **guest-ledger**
   (the one you created in Part 2) and click **Import** next to it.
4. On the configuration screen, look for a section called
   **Environment Variables**. You need to add two:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | paste your **Project URL** from Part 4 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | paste your **anon public** key from Part 4 |

   Type the name exactly as shown (copy-paste it to avoid typos), paste
   the matching value, and click **Add** after each one.
5. Leave everything else as the default.
6. Click the big **Deploy** button.
7. Wait 1-2 minutes. You'll see a progress screen, then a "Congratulations!"
   screen with a screenshot of your live site and a URL like
   `guest-ledger-yourname.vercel.app`.

**That URL is your live website.** Anyone can visit it right now.

---

## Part 6 — Test it before sharing it

Do these checks before sending the link to anyone:

1. Click your live URL. Confirm the page loads and looks right.
2. Add a test guest using the form at the bottom (try uploading a
   photo too).
3. Confirm you can see it appear in the list above.
4. Open the same URL in an **incognito/private window** (or a
   different browser) and click "Confirm" on that same guest — this
   simulates a different visitor. Do this from 3 different
   incognito windows to watch it flip to "✓ Confirmed."
5. Try the **Flag** button the same way, to make sure that works too.
6. Once you're happy, go back into Supabase's **Table Editor** (left
   sidebar), open the `guests` table, and delete your test entry so it
   doesn't clutter the real list — click the row, then the trash icon.

---

## You're done

Your site is live at the `.vercel.app` URL from Part 5. A few optional
next steps, only if you want them:

- **Custom domain** (like `ourguestledger.com`): buy a domain from
  anywhere (Namecheap, GoDaddy, etc.), then in Vercel go to your
  project → **Settings** → **Domains** and follow the prompts to
  connect it. Vercel will tell you exactly what DNS records to add at
  your domain registrar.
- **Changing site behavior** (how many confirmations/flags are needed,
  categories, etc.): see the "Adjusting the rules" section in
  `README.md` in this same folder.
- **Something breaks after you make a change**: in Vercel, every time
  you update the files on GitHub, Vercel automatically redeploys the
  site within a minute or two — you don't need to do anything manually
  after the first deploy.

If you get stuck on any step, the most common fixes are:
- **Site loads but the guest list won't load / shows an error toast**:
  double check the two Environment Variables in Vercel are typed
  exactly right (Part 5, step 4), then redeploy (Vercel → your project →
  **Deployments** tab → click the "..." on the latest one → **Redeploy**).
- **SQL step showed an error**: go back to Part 3 and make sure you
  copied the *entire* `schema.sql` file, not just part of it.
