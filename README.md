# TeachWise

A Class 11 Mathematics portal with an AI tutor (Navayuga International Business Case Competition, Case 2: TeachWise).

Students get sessions and private notes, a backlog for missed classes, homework and deadlines, a timetable, their own scores and class position (never anyone else's), and an AI tutor. The tutor names the topic of any assignment question and points to the teacher's readings, but never gives the answer. When a student is stuck on the same topic repeatedly, it offers to send the question to the teacher. Teachers get a class performance heatmap filterable by topic and quiz, a questions inbox, a readings editor, attendance and editable AI rules.

## What's in this project

| Path | What it does |
| --- | --- |
| `index.html` | The whole portal: student pages, teacher dashboard, AI tutor and its rules engine |
| `claude.js` | Sends each tutor turn to the Anthropic API (your key stays on the server) |
| `db.js` | Shared live data (chats, inbox, rules, activity) in Redis |
| `login.js` | Checks the teacher passcode |
| `health.js` | Tells the page what's switched on |

All files sit at the top level (no folders); `vercel.json` routes `/api/*` to the server files. No build step and no npm packages.

## Deploy on Vercel (about 5 minutes)

1. **Import the repo.** On vercel.com, go to **Add New → Project**, pick this GitHub repo, then click **Deploy**. Leave every setting at its default.
2. **Add the database.** In the project, open **Storage → Create Database → Upstash for Redis** (the free plan is fine) and connect it to the project. This adds the database settings automatically.
3. **Add the settings.** Go to **Settings → Environment Variables** and add:
   - `ANTHROPIC_API_KEY`: your key from console.anthropic.com. **Required** for the live tutor.
   - `MENTOR_PASSCODE`: the passcode for the teacher dashboard. **Recommended.** Without it, anyone can open the teacher view.
   - `ANTHROPIC_MODEL`: *optional*. Defaults to `claude-sonnet-5-5`.
   - `AI_CALLS_PER_10_MIN`: *optional*. AI requests allowed per visitor per 10 minutes; defaults to 40.
4. **Redeploy.** Go to **Deployments → ⋯ → Redeploy** so the new settings take effect.

Your public link is the `*.vercel.app` address Vercel shows. You can add your own domain under **Settings → Domains**.

## Good to know

- **Cost control:** set a monthly spend limit on your Anthropic key in console.anthropic.com. Every visitor's chat uses your key. The site also limits how often each visitor can call the AI.
- **What still works without the settings:**
  - Without the AI key, a built-in rules-based tutor still routes questions to topics and readings.
  - Without the database, each visitor gets their own copy, kept only in their browser.
- **What the server enforces:** only the teacher (with the passcode) can change AI rules, attach readings, reply to questions or reset data.
- **What's sample data:** student records (quiz scores, attendance, sessions) are built-in samples, so the demo needs no school system.
