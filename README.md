# TeachWise

An AI teaching assistant for the AI Fellowship (Navayuga International Business Case Competition, Case 2).

Students chat with a Claude-powered tutor. A rules engine, which runs in code outside the AI, decides what the tutor may see, what it may do, and when it must bring in a human mentor. Mentors get a live console with escalations, approvals, direct replies, a class overview, a full activity log and editable rules.

## What's in this project

| Path | What it does |
| --- | --- |
| `index.html` | The whole web app: student view, mentor console, rules engine, consent flow |
| `api/claude.js` | Sends each tutor turn to the Anthropic API (your key stays on the server) |
| `api/db.js` | Shared live data (chats, inbox, rules, activity) in Redis |
| `api/login.js` | Checks the mentor passcode |
| `api/health.js` | Tells the page what's switched on |

No build step and no npm packages.

## Deploy on Vercel (about 5 minutes)

1. **Import the repo.** On vercel.com, go to **Add New → Project**, pick this GitHub repo, then click **Deploy**. Leave every setting at its default.
2. **Add the database.** In the project, open **Storage → Create Database → Upstash for Redis** (the free plan is fine) and connect it to the project. This adds the database settings automatically.
3. **Add the settings.** Go to **Settings → Environment Variables** and add:
   - `ANTHROPIC_API_KEY`: your key from console.anthropic.com. **Required** for the live tutor.
   - `MENTOR_PASSCODE`: the passcode for the mentor console. **Recommended.** Without it, anyone can open the mentor view.
   - `ANTHROPIC_MODEL`: *optional*. Defaults to `claude-sonnet-5-5`.
   - `AI_CALLS_PER_10_MIN`: *optional*. AI requests allowed per visitor per 10 minutes; defaults to 40.
4. **Redeploy.** Go to **Deployments → ⋯ → Redeploy** so the new settings take effect.
5. **Load the sample inbox.** Open the site, sign in as the mentor, go to **Agent rules**, and click **Reset demo data**.

Your public link is the `*.vercel.app` address Vercel shows. You can add your own domain under **Settings → Domains**.

## Good to know

- **Cost control:** set a monthly spend limit on your Anthropic key in console.anthropic.com. Every visitor's chat uses your key. The site also limits how often each visitor can call the AI.
- **What still works without the settings:**
  - Without the AI key, the site runs six built-in sample scenarios.
  - Without the database, each visitor gets their own copy, kept only in their browser.
- **What the server enforces:** only the mentor (with the passcode) can change rules, decide inbox items, send mentor messages or reset data.
- **What's sample data:** student records (marks, submissions, progress) are built-in samples, so the demo needs no school system.
