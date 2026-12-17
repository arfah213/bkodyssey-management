You are the builder for **Bkodyssey**. Stages 1, 2 and 2.5 are approved. This prompt covers **stage 3: Reminders and Home**. The architect reviews at five screen widths when you finish.

## Read first
1. `docs/PLAN.md`. Updated for this stage:
   - **§4:** `projects.refused_on`
   - **§5:** "Home", "Reminders" (time sections, the "Mark done" table, follow-up fallback) and the new **"Metrics"** section
   - **§6.4:** the "Today" card
   - **§6.11:** wide screens
2. `docs/STAGE-2.5-REVIEW.md` section B: the fixes you do first.

If anything here conflicts with PLAN.md, stop and ask.

## Hard rules (unchanged)
1. **No git** until the owner says so.
2. **Only stage 3.** No reports, PDF, Excel, "Export everything" or backup nudge; those are stage 4. Reports stays a placeholder.
3. **Never** use the service-role key.
4. **Ask before deleting** anything you didn't create in this stage.
5. **Don't edit `docs/PLAN.md`.** Raise disagreements in the report.
6. **Studio Paper (§6) and the layout rules (§6.11) apply.**
7. **Never skip custom UI.** New components go on `/dev/ui` first, in all states and both themes.
8. **Database changes only in a new migration**, plus `supabase/upgrade-stage-3.sql` (one transaction) for the owner's project. Regenerate `setup.sql`.
9. **No Supabase calls in components.** Use query hooks in `src/lib/queries/`.

---

## Part 1: Fixes from the stage 2.5 review (do first)

1. **Atomic per-ad save.**
   - Add an RPC `save_project_ads(p_project uuid, p_rows jsonb)`: `security invoker`, `set search_path = ''`, `authenticated` only (revoke from `public`, `anon`).
   - In one transaction, it inserts new rows, updates existing ones by id, deletes rows not in `p_rows`, sets `position` from the array order, and returns the saved rows.
   - It rejects bad input with a clear error: an unknown row id, a row from another project, a negative price or duration, or a project that isn't itemized.
   - The drawer calls it **once**.
   - Tests:
     - a second user can't touch another user's project
     - bad input changes nothing
     - totals are right afterwards
2. **Wide screens:** from 1600 px, center the page frame in the space right of the sidebar (PLAN §6.11).
3. **"Price per ad"** stays empty (not "Rs 0") when a package filled the total, and keeps the "≈ Rs 19,000 each" hint.
4. **Uniform summary line** in the Ads card: "5 ads · 30 sec each · Rs 18,400 each · Rs 92,000 total". Leave out any part that's empty.
5. **Empty cards:** keep only the header "+ Add". The inline empty text becomes plain ("No scripts yet").
6. **Breadcrumb:** no chevron after the last item.

---

## Part 2: Database (migration `…000007_reminders_metrics.sql`)

1. **`projects.refused_on date`.**
   - A `before update` trigger sets it to `public.local_today()` when the stage changes **to** `refused` (if it's empty), and clears it when the stage changes **away** from `refused`.
   - Backfill existing refused projects with `updated_at::date`.
   - Keep `updated_at` unchanged during the backfill, as in migration 6.
2. **Rebuild `project_overview` and `client_overview`.** They select `p.*`, so drop `client_overview`, then `project_overview`, and recreate both exactly as in migration 6, so the new column is included. Restore `security_invoker` and the grants, and test them.
3. **New view `project_reminder_facts`** (`security_invoker`, `anon` revoked, `authenticated` select). One row per project:
   - `project_id`
   - `last_script_sent_on`: the latest `scripts.sent_on`
   - `open_revisions`
   - `oldest_open_revision_on`
   - `oldest_open_revision_details`
4. **RPC `mark_project_delivered(p_project uuid, p_all_ads boolean, p_set_stage boolean)`**: `security invoker`, `authenticated` only. In one transaction:
   - set `delivered_on` to today if it's empty
   - if `p_all_ads`: uniform projects get `ads_delivered = ad_count`; itemized projects get `delivered_on = today` on every undelivered row (the trigger updates the counts)
   - if `p_set_stage` and the stage is before `delivered` (inquiry … in_production): set the stage to `delivered`
   - return the updated project
5. **RPC `period_summary(p_from date, p_to date)`**: `security invoker`, `stable`, `authenticated` only.
   - Returns one JSON object with every metric in **PLAN §5 "Metrics"**, using exactly those definitions.
   - Keys: `inquiries`, `scripts_sent`, `accepted`, `refused`, `conversion` (null when 0/0), `delivered`, `delivered_on_time`, `delivered_late`, `delivered_no_due`, `collected`, `outstanding_now`, `active_now`.
   - Reject `p_from > p_to`.
   - **Stage 4 reports will reuse this function**, so get it right now.
6. **Tests:**
   - the `refused_on` trigger, both ways
   - the views rebuilt with their grants, `anon` denied
   - `project_reminder_facts`
   - `mark_project_delivered`, in both ad modes and with the stage rule
   - `period_summary` against hand-counted fixtures, including range edges (first and last day inclusive), refused-then-reopened, no due date, and completed-but-unpaid in outstanding
   - a second user sees nothing in any of the new objects

---

## Part 3: Reminder rules (`src/lib/reminders.ts`, pure and fully unit-tested)

**Input:** rows from `project_overview` joined with `project_reminder_facts`, `follow_up_after_days` from settings, and `today` (the device's local date, as `YYYY-MM-DD`).

**Output:** a list of `ReminderItem`:
- `id`: stable, `<type>:<project_id>`
- `type`
- `project_id`, `client_id`, `client_name`, `project_title`
- `due` (date)
- `label`: what's due, in plain words
- `amount`: payments only
- `bucket`: `overdue` / `today` / `tomorrow` / `week` / `later`
- `relative`: "2 days late", "Today", "Tomorrow", "Fri 19 Dec", "3 Jan"

The rules are in PLAN §5 "Reminders" exactly. Notes:
- **Only `is_active` projects, except Payment pending,** which uses `is_billable` (so completed-but-unpaid shows). Refused and cancelled never show.
- **Labels:**
  - "Delivery due"
  - "Rs 65,000 pending"
  - "Product not received"
  - "Follow up (script sent 4 days ago)", or "No follow-up date"
  - "Revision: Shorten the intro", or "2 revisions open"
  - "Shoot"
- **Buckets:**
  - Overdue: < today
  - Today
  - Tomorrow
  - This week: today + 2 … today + 6
  - Later: ≥ today + 7

  Shoot items for yesterday show as overdue only on the day after the shoot, then drop off.
- **Sort:** by due date, then a fixed type order (delivery, payment, shoot, product, revision, follow-up), then client name.
- **Unit tests** cover:
  - every rule, every bucket boundary (today, +1, +2, +6, +7, −1)
  - itemized and uniform projects
  - completed-unpaid (payment only)
  - refused and cancelled (nothing)
  - each follow-up fallback
  - the shoot drop-off
  - sort stability
  - month and year rollover

## Part 4: Reminders page (`/reminders`)

**Header:**
- title "Reminders" and a total count
- filter chips (multi-select, with counts, stored in the URL as `?type=delivery,payment`). None selected means all.
- the chip keys match the Home links

**Sections:**
- Overdue (danger dot), Today, Tomorrow, This week, Later.
- Each section has a count. Empty sections are hidden.
- **Later is collapsed after 10 items**, with "Show all".

**Row:**
- status dot by type, client name (links to the client), project title (links to the project)
- the label, the relative date, and the amount for payments
- actions: **Call · WhatsApp · Mark done · Open** (no "Mark done" for shoot)
- **Laptop:** a table-like list. Row 56–64 px. Actions on the right, always visible (not hover-only, so they work on touch screens).
- **Phone:** a card row with the actions as icon buttons; "Mark done" is a labeled button.

**"Mark done"** follows PLAN §5's table. Always confirm, use the drawer/sheet overlays, and show a toast with **Undo** where the change can be reversed.

| Item | Behavior |
|---|---|
| Delivery | A confirm with two checkboxes, "Mark all ads delivered" and "Move stage to Delivered", both on by default and shown only when they'd change something. It calls `mark_project_delivered`. Undo restores the previous values. |
| Payment | Opens the existing Add payment drawer, with the remaining balance and kind `final` filled in |
| Product | Confirm, then set received today. Undo restores the previous status and date. |
| Follow-up | A small drawer: "Follow up again in [1] [3] [7] days" (sets `follow_up_on`), or "Update stage" (opens the stage menu) |
| Revision | When the project has one open revision, confirm and close it. When it has several, open the project's revisions. |

**When there's nothing due:** a page-level empty state, "You're all caught up", with "Nothing is due or overdue." No exclamation marks.

Data refreshes on window focus, and after any mutation that changes it.

## Part 5: Home (`/`)

**Layout:** laptop is a 12-column grid; phone is stacked.

1. **Header:** greeting by time of day ("Good morning"/"Good afternoon"/"Good evening"), today's date, and the "New" button.
2. **Today card** (ink signature card, PLAN §6.4), spanning 8 columns on laptop:
   - **Three main counts:** deliveries due today (the only yellow number), overdue (all types), payments pending (Today + Overdue buckets).
   - **A secondary line:** "2 follow-ups due · 1 shoot today".
   - **Each count links to `/reminders`** with the matching filter. "Overdue" links to the page scrolled to the Overdue section.
3. **Up next** (4 columns on laptop): the next 5 reminder items from today onward (not overdue). Each shows client, label and relative date, and links to its project. Link: "All reminders".
4. **This month:**
   - A month switcher ("‹ December 2026 ›"; the next arrow is disabled at the current month, with a reason).
   - Stat tiles from `period_summary`:
     - Collected
     - Outstanding now
     - New inquiries
     - Accepted / Refused with conversion %
     - Delivered on time / late
     - Active now
   - "Now" tiles carry a small "now" label, so it's clear they don't change with the month.
   - Phone: 2 per row. Laptop: 3 per row.
5. **First use:** when there are no projects at all, keep the "Add your first project" empty state instead of zeros.

Loading uses skeletons shaped like the final layout. Errors show inline, with Retry.

## Part 6: Tests and checks

- **Unit tests:** `reminders.ts` (Part 3), greeting by hour, month-switcher limits.
- **Database tests:** Part 2.
- **`verify.mjs`** at **390, 768, 1280, 1440 and 1920 px**, light and dark:
  - seed projects that hit every reminder type and bucket
  - check the counts on Home match the Reminders page
  - follow each Today-card link to the right filter
  - run every "Mark done" path, including Undo
  - follow-up snooze moves the item to the right bucket
  - month switch on Home changes the stats; "now" tiles don't change
- **Layout assertions from 2.5 still pass.** Add:
  - at ≥ 1600 px the frame is centered (left and right spare space within 1 px)
  - reminder row actions are visible without hover
- **Grep check, as before.**

## Owner steps (put in the report)
1. Run `supabase/upgrade-stage-3.sql` in the SQL Editor.
2. On the laptop and an iPhone:
   - open Home
   - tap each count on the Today card
   - mark one delivery and one revision done
   - snooze a follow-up
   - switch the Home month

## Stop and report
Write `docs/STAGE-3-REPORT.md` with:
1. The Part 1 fixes, with proof.
2. Files and migrations added or changed.
3. Deviations, and why.
4. Owner steps, copy-paste ready.
5. Results: build (chunk sizes), `npm test`, `verify.mjs`, the contrast script, the grep check.
6. Screenshots in `docs/screenshots/stage-3/` at all five widths, light and dark:
   - Home (with data, and first use)
   - Reminders (full, filtered, all caught up)
   - each "Mark done" overlay
   - project page showing fixes 3–5
7. Open questions.
