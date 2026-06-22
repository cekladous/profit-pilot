# Getting Profit Pilot live — setup guide

This app is plain React + Postgres, with no Base44 dependency. You'll need
two free accounts: **Supabase** (database + login) and **Render** (hosting).
Total cost at your current scale: **$0/month**, with a predictable flat
upgrade path if you outgrow the free tiers later.

---

## Step 1 — Create your Supabase project (~5 min)

1. Go to **supabase.com** → Sign up (free) → "New project"
2. Pick any project name (e.g. "profit-pilot"), set a database password
   (save it somewhere — you won't need it day-to-day, but keep it safe)
3. Wait ~2 minutes for the project to finish provisioning

## Step 2 — Load the database schema

1. In your Supabase project, click **SQL Editor** in the left sidebar
2. Click **New query**
3. Open `db/schema.sql` from this project, copy the whole file, paste it in, click **Run**
4. Repeat with `db/rls-policies.sql` (run this one *after* schema.sql, not before)

That's your entire database — every table, every relationship, every
security rule — created in two pastes.

## Step 3 — Get your API keys

1. In Supabase, go to **Project Settings → API**
2. Copy the **Project URL** and the **anon public** key
3. In this project folder, create a file named `.env.local` with:

```
VITE_SUPABASE_URL=your_project_url_here
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

## Step 4 — Turn on email/password login

1. In Supabase: **Authentication → Providers**
2. Make sure **Email** is enabled (it is by default)
3. Authentication → Settings → turn OFF "Confirm email" for now if you want
   to log in immediately without checking an inbox each time (you can turn
   it back on later once you're ready for other people to sign up)

## Step 5 — Push this code to GitHub

If you don't already have a GitHub account, make one (free) at github.com.
Then, from a terminal in this project folder:

```
git init
git add .
git commit -m "Initial Profit Pilot rebuild"
```

Create a new repository on GitHub (no README needed), then follow GitHub's
instructions to push an existing local repo — it'll give you two commands
to copy/paste.

## Step 6 — Deploy to Render (~5 min)

1. Go to **render.com** → Sign up (free) → **New → Static Site**
2. Connect your GitHub account, select your repo
3. Build command: `npm install && npm run build`
4. Publish directory: `dist`
5. Under **Environment Variables**, add the same two values from your
   `.env.local` file (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)
6. Click **Create Static Site**

Render will build and deploy automatically. Every time you push a code
change to GitHub, it redeploys on its own — no further action needed.

---

## Running it on your own computer first (recommended before deploying)

```
npm install
npm run dev
```

Then open the local URL it prints (usually `http://localhost:5173`).
This lets you create your account, click through every page, and catch
anything that needs fixing before it's live on the internet.

## What to test first

1. Sign up with your real email — confirm a `shops` row and default
   `settings` row get created automatically
2. Go to **Settings** and enter your real fee rates, overhead, and markup
3. Create a **Customer**
4. Create a **Quote** for a real piece you've priced before — compare the
   number it gives you against what you actually charged, to sanity-check
   the math matches your expectations
5. Convert that quote to an **Order**
6. Log a few **Reconciliation** test entries (one Etsy, one Zelle) and try
   matching one against a manually-added bank deposit

## If something breaks

Most issues at this stage trace back to one of:
- `.env.local` values copied wrong (extra space, missing quote)
- RLS policies not run, or run before schema.sql instead of after
- "Confirm email" still on, so your account exists but isn't usable yet

Bring me the exact error message and which step you were on — that's
enough for me to debug it with you.
