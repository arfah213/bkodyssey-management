# Stage 3 review (architect)

Reviewed 2026-12-17 against `docs/PLAN.md` (§5 Home, Reminders, Metrics; §6.4; §6.11) and `docs/BUILDER-STAGE-3.md`.

## Verdict: **Approved, on one condition: the owner runs the SQL.**

Home and Reminders match the plan, the six stage 2.5 fixes are done, and the database work is correct.

**The real project doesn't have the stage 3 SQL yet.** I checked it signed out:
- `project_reminder_facts` returns "not found"
- `period_summary`, `mark_project_delivered` and `save_project_ads` return "not found"

Until `supabase/upgrade-stage-3.sql` is run, Home, Reminders and saving per-ad rows fail on the real project.

## What I checked myself

| Check | Result |
|---|---|
| `npm test` | 194/194 (re-run) |
| `npm run build` | Passes. Home 3 kB and Reminders 4 kB gzip, each loaded only when opened. |
| `scripts/contrast.mjs` | 0 fails |
| Native controls grep, Supabase calls in components | Clean |
| `upgrade-stage-3.sql` = migration 7 | Same content |
| Real project | **Not applied yet** (see above) |

**SQL**
- **`refused_on` trigger:**
  - set on insert or on a change to `refused`; cleared when the stage leaves `refused`
  - the backfill keeps `updated_at` unchanged
  - correct
- **Views:** rebuilt as in migration 6, with `security_invoker`, `anon` revoked and grants restored. Correct.
- **`project_reminder_facts`:** `security_invoker`, `authenticated` only. Correct.
- **`mark_project_delivered`:**
  - locks the row
  - handles both ad modes; itemized ads go through the sync trigger
  - only moves stages before `delivered`
  - correct
- **`period_summary`:**
  - every metric matches PLAN §5 "Metrics"; ranges include both ends; conversion is null at 0/0
  - rejects a reversed range
  - correct
- **`save_project_ads`:**
  - one transaction, and locks the project
  - rejects repeated rows, unknown or other projects' rows, negative values, and uniform projects
  - an empty list deletes every row, as intended
  - inserts use the project's own owner
  - correct

**Reminder rules (`src/lib/reminders.ts`)**
- Payment is checked before the active test, so completed-but-unpaid projects show.
- Buckets, the follow-up fallbacks, revision grouping and the sort order all match the plan.

**Screens:**
- Home at 1920 (light) and 390 (dark)
- Reminders at 1440 and 390
- the delivery confirm at 1280

Layout follows §6.11. Row actions are visible without hover.

## A. Owner steps (in order)

1. Run `supabase/upgrade-stage-3.sql` in the SQL Editor.
2. Tell the architect, who re-runs the signed-out check. The builder's curl commands in the report do the same.
3. On the laptop and an iPhone:
   - tap each Today count
   - mark one delivery and one revision done, and Undo one
   - snooze a follow-up
   - switch the Home month

## B. Fixes for the stage 4 prompt

1. **Shoots are never overdue.**
   - A shoot from yesterday currently sits in Overdue as "1 day late" and adds to the Home overdue count. It has no "Mark done", so it can't be cleared.
   - Rule changed in PLAN §5: shoots show only while `shoot_on ≥ today`.
2. **Today card numbers are too small for the signature card.** At 1920 the card is mostly empty space. Make the three counts the display size (about 40–48 px on laptop, 32 px on phone).
3. **Phone reminder rows are tall** (about 135 px each).
   - Put the relative date on the label line, and keep the icon buttons and "Mark done" on one row.
   - Aim for about 100 px per row.

## C. Decisions on the builder's questions and deviations

| Item | Decision |
|---|---|
| Today counts open the whole type, not only today's | **Accepted.** Items are grouped by date, so today's are easy to find. |
| "Mark done" confirms are dialogs; payment and follow-up use drawers | **Accepted** (matches PLAN §5) |
| Home laptop layout (Today and This month in 8 columns, Up next beside) | Accepted |
| `refused_on` also set for projects created as refused | Accepted |
| Backfill date in UTC | Accepted (at most a day off, for old rows only) |
| Delivery Undo is several writes | Accepted for now. Undo is rare, and the project page shows the result. |
| Reminders worked out on the device | Accepted for hundreds of projects. Revisit at several thousand. |
| Node 24, Vercel Hobby | Still open (owner) |
