# Stage 3 report: Reminders and Home

Built 2026-12-17. Stage 4 has not been started (Reports is still a placeholder, no export, no backup nudge). No git repository, no deploy, `docs/PLAN.md` not edited, earlier migrations not edited.

**Do this first:** run `supabase/upgrade-stage-3.sql` (section 4). Home, Reminders and saving per-ad rows need it.

## Status

| Check | Result |
|---|---|
| `npm run build` | Passes |
| `npm test` | 194 of 194 |
| `node scripts/verify.mjs` | 1342 of 1342, at 390, 768, 1280, 1440 and 1920 px, light and dark |
| `node scripts/contrast.mjs` | 0 fails |
| `npm audit --omit=dev` | 0 vulnerabilities |
| **Against your real Supabase** | **Not run** |
| **Real iPhone / Safari** | **Not tested** |

The browser checks use the local imitation of Supabase. The four new database functions have not met real PostgREST.

## 1. Stage 2.5 review fixes

| # | Fix | Proof |
|---|---|---|
| 1 | All-or-nothing per-ad save: `save_project_ads` | Database tests: insert, update, delete and order in one call; negative price or duration, unknown id, another project's row, a repeated row and a uniform project are all rejected with nothing changed; a second user and `anon` are refused |
| 2 | Frame centred from 1600 px | Check "frame is centred" at 1920: equal space left and right, within 1 px |
| 3 | Price per ad no longer shows "0" | `new-project-*.png` |
| 4 | "5 ads · 30 sec each · Rs 18,400 each · Rs 92,000 total", empty parts left out | Unit test; `project-uniform-*.png` |
| 5 | Empty cards have only the header action | `project-empty-*.png`. Also applied to client projects and packages |
| 6 | No chevron after the breadcrumb | `project-*-1280/1440/1920-*.png` |

## 2. Files and migrations

**`supabase/migrations/20261217000007_reminders_metrics.sql`**
- `projects.refused_on`, its trigger and backfill
- both views rebuilt, with grants
- `project_reminder_facts` view
- `mark_project_delivered`, `period_summary`, `save_project_ads`

`supabase/upgrade-stage-3.sql` is that migration in one transaction. `setup.sql` regenerated.

**Added**
- `src/lib/reminders.ts` (pure rules), `calendar-text.ts` (greeting, month), `useToday.ts`, `queries/reminders.ts`, tests
- `src/components/forms/mark-done.tsx`, `src/components/project/stage-menu.tsx` (stage rules, now shared)
- `src/components/ui/reminder-row.tsx`, `month-switcher.tsx`, both on `/dev/ui` under "Stage 3"
- `scripts/verify-stage3.mjs`

**Changed**
- Home and Reminders built
- Confirm dialog can hold options; the Today card has a second line; stat tiles have a "now" tag
- Any saved change now refreshes reminders and figures

## 3. Deviations and choices

- **Confirms are centred dialogs** (delivery, product, revision), as PLAN §5 lists for confirms. Payment and follow-up use the drawer or sheet. The prompt's "use the drawer/sheet overlays" could be read the other way.
- **Home on laptop:** Today and This month share the 8 columns, with Up next beside them. A full-width month row would have left the Today card stretched or a gap under it.
- **`refused_on` is also set for a project created as refused,** not only on a change.
- **The backfill uses `updated_at::date`** as specified, which is the date in UTC.
- **"Follow-ups due"** on the Today card counts today's only; older ones are in Overdue.
- **A count's link shows the whole type.** "1 delivery today" opens every delivery reminder, grouped by date.
- **Dot colours:** red for anything overdue, blue for payments and follow-ups, grey otherwise.
- **Undo:** delivery, product, follow-up and revision have it. A payment is edited or deleted on the project.
- **Delivery Undo is two or three writes,** not one transaction. If the connection drops during it, check the project.
- **Reminders reads every project** and works the list out on the device. That is fine for hundreds; at several thousand it should move to the database.

## 4. Your steps

**1. Run the SQL.** Supabase → SQL Editor → paste all of `supabase/upgrade-stage-3.sql` → Run.

**2. Check the new objects are closed to signed-out users.** Both must return a permission error (`42501`):

```powershell
$e = @{}; Get-Content .env.local | Where-Object { $_ -match '^(\w+)=(.*)$' } | ForEach-Object { $e[$Matches[1]] = $Matches[2].Trim('"') }
curl.exe -s "$($e.VITE_SUPABASE_URL)/rest/v1/project_reminder_facts?select=*" -H "apikey: $($e.VITE_SUPABASE_ANON_KEY)"
curl.exe -s "$($e.VITE_SUPABASE_URL)/rest/v1/rpc/period_summary" -H "apikey: $($e.VITE_SUPABASE_ANON_KEY)" -H "Content-Type: application/json" -d '{\"p_from\":\"2026-12-01\",\"p_to\":\"2026-12-31\"}'
```

**3. On the laptop and an iPhone:**

```powershell
npm run dev -- --host
```

- Open Home and tap each count on the Today card.
- Mark one delivery and one revision done, and press Undo once.
- Snooze a follow-up.
- Switch the Home month.

## 5. Results

```
> tsc -b && vite build
index            17.70 kB │ gzip:  7.06 kB
home              7.74 kB │ gzip:  2.99 kB
reminders         9.39 kB │ gzip:  3.68 kB
vendor-query     36.45 kB │ gzip: 10.62 kB
zod             120.90 kB │ gzip: 36.97 kB
vendor-radix    139.51 kB │ gzip: 43.76 kB
vendor-supabase 203.08 kB │ gzip: 51.90 kB
vendor-react    310.93 kB │ gzip: 98.04 kB
✓ built, PWA precache 68 entries

> vitest run
 Test Files  6 passed (6)
      Tests  194 passed (194)

node scripts/verify.mjs      1342/1342 checks passed
node scripts/contrast.mjs    0 fails
```

**Grep of `src/*.tsx`** for native controls, browser dialogs and raw hex: only the hidden file input in `ui/file-upload.tsx` and the words "Replaces confirm()" in a comment. No component calls Supabase.

## 6. Screenshots

`docs/screenshots/stage-3/`, named `<screen>-<width>-<light|dark>.png`:
`home`, `home-first-use`, `reminders-full`, `reminders-filtered`, `reminders-empty` (all caught up), `mark-delivery`, `mark-payment`, `mark-product`, `mark-followup`, `mark-revision`, `project-uniform`, `project-empty`, `new-project`, plus `dev-ui-stage-3-<width>`.

## 7. Open questions

1. Should the Today counts link to only today's items, not the whole type?
2. Confirm dialogs or drawers for "Mark done" (section 3)?
3. Node 24 and Vercel Hobby are still open.
