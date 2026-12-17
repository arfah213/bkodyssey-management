You are the builder for **Bkodyssey**. Stage 2 works, but the owner tested it on a laptop and **rejected the UI**:
- it feels cramped
- forms open as phone-sized dialogs on a large screen
- the project page looks like a form dump

**Stage 3 is paused.** This stage is a **UI revamp, plus one data feature: per-ad duration and price.** The architect reviews it at five screen widths before stage 3 resumes.

## Read first
1. `docs/PLAN.md`. The sections that changed for this stage:
   - **§4:** `projects` new columns, the `project_ads` table
   - **§5:** "Project detail" and "New / edit forms"
   - **§6.11:** layout and responsive rules (new)
   - **§9:** stage 2.5
2. `docs/STAGE-2-REVIEW.md` section B: three carry-over items, included below.

If anything here conflicts with PLAN.md, stop and ask.

## Hard rules (unchanged)
1. **No git.** No `git init`, commits or GitHub until the owner says so.
2. **No Reminders logic, Home stats or reports yet.** Those are stage 3+.
3. **Never** use the service-role key.
4. **Ask before deleting** anything you didn't create in this stage.
5. **Don't edit `docs/PLAN.md`.** Raise disagreements in the report.
6. **Studio Paper (PLAN §6) still applies:** tokens, Archivo, yellow kept scarce, no shadows except overlays.
7. **Never skip custom UI.** Only components from `src/components/ui/`. New components go on `/dev/ui` first, in all states and both themes.
8. **Database changes only in new migrations.** Give the owner the exact SQL to run on the existing project.

---

## Part 1: What's wrong (root causes found by the architect)

| Symptom the owner saw | Cause | Fix |
|---|---|---|
| Everything sits in a narrow centered column on a 1900 px screen | `AppShell.tsx`: `mx-auto max-w-4xl` (896 px) | Page frame per §6.11: left-aligned next to the sidebar, 40 px padding, max 1200 px (1320 px ≥ 1440) |
| New project opens as a 448 px phone-like dialog on laptop | `ui/dialog.tsx`: `max-w-md` for every form | Overlays by size (§5 table): new project = full page; edits = 560 px right drawer; confirms = 440 px dialog |
| Settings is a thin strip | `settings.tsx`: `max-w-md` | Settings becomes a two-column page on laptop: a section list on the left (Appearance, Packages, Follow-ups, Reports, Account), content on the right |
| Labels tiny, helper text glued to the next label ("Like Eid campaign" touching "Package") | 12 px labels, no field spacing system | Form spacing per §6.11 (label 13, 6/6/20/32 spacing) |
| Project page: chips stacked one per line, "Duration 30" with no unit, "5 ads" repeating "Number of ads 5", floating hairline sections, big empty icon blocks, cramped "Price" + "Add payment" header | No layout plan for the page | Rebuilt per the wireframes below |

**First check:** after adding a project, the Clients list must update its counts (active projects, balance) without a reload. The owner's screenshot showed 0 active projects for a client with an Accepted project. It may have been taken before the project existed, but prove it with a browser check.

---

## Part 2: Layout system (build this first; every screen uses it)

Build these layout components in `src/components/layout/`, with demos on `/dev/ui` under "Layouts":
- **`Page`:** title, optional breadcrumb, header actions, and the frame from §6.11.
- **`Grid`:** 12 columns on laptop, stacked on phone. Helpers for `main` (8) and `side` (4).
- **`Card` / `CardHeader`:** title, optional count, actions on the right, overflow ⋯. The header sits *inside* the card.
- **`Drawer`:** right side, 560 px (720 px variant), scrim, focus trap, Escape and click-outside close, pinned footer. On phone it becomes the existing bottom sheet. **One `FormOverlay` component picks drawer or sheet by width**, so screens never choose.
- **`FormSection`:** group title + fields. **`FieldRow`:** two short fields side by side on laptop, stacked on phone.
- **`InlineEmpty`:** "No scripts yet · Add script", in one line.
- **`StageTrack`:** horizontal steps on laptop, "Step 4 of 8 · Accepted" on phone. Refused and cancelled show as an ended state.
- **`KeyFigures`:** a row of 4 stat tiles. Two by two on phone.

**Type and spacing:** apply the §6.11 scale. On laptop:
- labels 13 px
- body and values 15–16 px
- section titles 17 px
- page titles 28 px

---

## Part 3: Per-ad duration and price (new data feature)

The owner: *each ad's duration can differ, and the price can differ per ad or be the same. Give a checkbox to switch.*

### Migration `…000006_project_ads.sql`
1. **`projects`:**
   - add `ads_uniform boolean not null default true`, `ad_duration_sec int` and `ad_unit_price numeric(12,2)`
   - backfill `ad_duration_sec` from `ad_duration` where it parses: `30`, `30s`, `30 sec` → 30; `1m`, `1 min` → 60; `1:30` → 90
   - leave `ad_duration` in place, unused
2. **New table `project_ads`**, per PLAN §4:
   - same base columns as other tables
   - composite FK `(project_id, owner_id)`, `on delete cascade`
   - RLS policies like the others, `anon` revoked
   - index on `project_id`
3. **Trigger on `project_ads`** (insert, update, delete): when the parent project has `ads_uniform = false`, set the parent's:
   - `ad_count` = number of rows
   - `ads_delivered` = rows with `delivered_on` set
   - `total_price` = sum of `price` (null if every price is null)
4. **Function `set_ads_mode(p_project uuid, p_uniform boolean)`**: `security invoker`, `set search_path = ''`, `authenticated` only. It does the switch in one transaction:
   - **To itemized:**
     - create `ad_count` rows (at least 1), titled "Ad 1…n"
     - each row gets the project's first ad type, `ad_duration_sec`, and the price `ad_unit_price`, or `total_price / ad_count` rounded to 2 decimals
     - the last row absorbs the rounding difference, so the total is unchanged
   - **To uniform:**
     - keep `total_price`, `ad_count` and `ads_delivered` as they are
     - set `ad_duration_sec` to the common duration if all rows agree, else null
     - set `ad_unit_price` to the common price if all rows agree, else null
     - delete the rows
   - The app warns before this (see the UI below).
5. **Views:** `project_overview` uses `p.*`, so new `projects` columns change its column list, and `create or replace` won't work.
   - **Drop `client_overview`, then `project_overview`, and recreate both exactly as in migration 5**, plus the new columns.
   - Restore `security_invoker`, the `anon` revoke and the `authenticated` select grant.
   - Test that the grants survive.
6. **`supabase/upgrade-stage-2.5.sql`** (one transaction) for the owner's existing project, and regenerate `setup.sql`.
7. **`database.types.ts`:** update it, and extend the column-name test to cover `project_ads`.

### Rules in the app
- **`total_price` stays the only number payments, balances and reports read.** Never calculate money elsewhere.
- **Uniform mode:**
  - Fields: number of ads, duration (seconds input with a "sec" suffix, plus quick chips for 15 / 30 / 45 / 60 / 90), and price per ad.
  - When count and price per ad are both filled, total = count × price per ad. The total is shown, not typed.
  - **Picking a package** sets `ad_count` and `total_price` from the package and leaves price per ad empty. It shows "Package price Rs 95,000 for 5 ads (≈ Rs 19,000 each)". Typing a price per ad switches to count × price, after the overwrite question from stage 2.
- **Itemized mode:**
  - A table of ads with columns title, type, platform, duration, price and delivered.
  - Add a row, remove a row (with confirm), and reorder (drag handle on laptop, up/down in the ⋯ menu on phone).
  - Total and count are read-only sums.
  - Delivered is a checkbox per row that sets `delivered_on` to today, with Undo. It replaces the stepper in this mode.
- **The switch:** a custom `Checkbox`, labeled **"Same duration and price for every ad"**. It calls `set_ads_mode`.
  - **Turning it off:** no warning. The rows are created from the current values.
  - **Turning it on, when the rows differ:** confirm first. "Ads have different durations or prices. Switching keeps the total (Rs X) but removes the per-ad details."
- **Duration display:** `30 sec`, `1 min`, `1 min 30 sec`, `—` when empty. Put this in `format.ts`, with tests.

---

## Part 4: Screens to rebuild

### 4.1 Project detail (`/projects/:id`): laptop wireframe

```
Clients / Aryan Khan
Eid Campaign                                   [Call] [WhatsApp] [⋯]
[● Accepted ▾]
●──────●──────●──────◉──────○──────○──────○──────○
Inquiry Script Negot. Accepted In prod. Delivered Revisions Completed

┌ Total ─────┐┌ Paid ──────┐┌ Balance ─────────┐┌ Delivery due ──┐
│ Rs 5,000   ││ Rs 0       ││ Rs 5,000 Unpaid  ││ 31 Dec · in 14d│
└────────────┘└────────────┘└──────────────────┘└────────────────┘

┌ Ads & requirement ──────────── Edit ┐ ┌ Payments ───── + Add  ⋯ ┐
│ Requirement text…                   │ │ Rs 5,000 total · 0 paid  │
│ Ad types   Reel  Story              │ │ (payment rows…)          │
│ Platforms  Instagram  TikTok        │ │ No payments yet · Add    │
│ ☑ Same duration and price for every ad │ └──────────────────────────┘
│ 5 ads × 30 sec × Rs 1,000 = Rs 5,000│ ┌ Schedule & delivery  Edit┐
│   — or, when unticked, the table —  │ │ Deal locked  17 Dec 2026 │
│ # Title   Type  Dur.   Price  Done   │ │ Shoot        —           │
│ 1 Ad 1    Reel  30 sec 1,000  ☐     │ │ Due          31 Dec 2026 │
└─────────────────────────────────────┘ │ 0 of 5 delivered ▬▬▬▭▭   │
┌ Scripts ───────────── + Add script ┐ └──────────────────────────┘
│ No scripts yet · Add script         │ ┌ Client's product    Edit ┐
└─────────────────────────────────────┘ │ Not needed               │
┌ Revisions ─────────── + Add ───────┐ └──────────────────────────┘
│ No revisions                        │ ┌ Client ──────────────────┐
└─────────────────────────────────────┘ │ Aryan Khan · FAST        │
┌ Notes ───────────────────── Saved ─┐ │ 0347 6871848  [Call][WA] │
│ textarea                            │ └──────────────────────────┘
└─────────────────────────────────────┘
       main: 8 columns                     side: 4 columns
```

**Phone layout:**
- the same blocks stacked in this order: header, stage track (compact), key figures (2×2), Ads & requirement, Payments, Schedule & delivery, Scripts, Revisions, Client's product, Notes, Client
- the bottom padding clears the tab bar and the safe area

**Rules:**
- Every block is a `Card`. Empty blocks use `InlineEmpty`.
- The stage button opens the existing stage menu, with the same rules and undo as stage 2.
- Price and discount move into the Payments ⋯ menu ("Edit price"), and open the drawer. In uniform mode the drawer edits count and price per ad; in itemized mode it only edits the discount, because the total is the sum of the rows.
- Chips sit in labeled rows ("Ad types", "Platforms"), wrapping, never one per line.

### 4.2 New project (`/projects/new`, full page)

**Laptop:** a two-column page with a pinned footer (Cancel / Create project).

| Left column | Right column |
|---|---|
| **Client** (combobox + create inline) | **Money:** price per ad or the itemized total, discount, net |
| **Basics:** title, stage, requirement | **Dates:** deal locked, delivery due, shoot |
| **Ads:** package, ad types, platforms, the same-for-all checkbox with count / duration / price per ad, or the per-ad table | **Notes** |

- **Phone:** the same sections as one scrolling page with a pinned footer.
- **Pre-select the client** when opened from a client page (`?client=<id>`).
- Keep the unsaved-changes guard and the package overwrite question.

### 4.3 Drawers (laptop) / sheets (phone)

- **Applies to:** every section edit, plus add/edit payment, script, revision, client form and package form.
- **Width:** 560 px. The client form and the itemized-ads editor use 720 px.
- **Inside:** `FormSection`s, and `FieldRow` for short fields.
- **Pinned footer:** Cancel (ghost) and Save (primary).

### 4.4 Clients list and client detail

**Clients list:**
- Full frame width.
- Table on laptop:
  - first column: avatar + name + business stacked
  - phone
  - active projects
  - balance due (badge)
  - last activity
  - row actions on hover: Call, WhatsApp, ⋯
- Row height 56, sticky header.
- Search and sort on one row, filter chips below.

**Client detail (laptop):** 8 + 4 grid.
- Main: projects as cards or a table (title, stage, due, balance, delivered x/y).
- Side: contact card, notes.

### 4.5 Settings

Two-column on laptop:
- Left: a section list (Appearance, Packages, Follow-ups, Reports, Account). Each section has its own URL hash.
- Right: the content.
- **Packages** becomes a table with an add/edit drawer.

On phone, the sections are stacked.

### 4.6 Home and placeholders

- No stats yet.
- Give Home a proper page frame: title, "New" button, and a page-level empty state in the upper third ("Add your first project", with the action).
- Reminders and Reports keep their placeholders inside the new frame.

### 4.7 Carry-overs from the stage 2 review

1. Labeled chip rows: covered by 4.1.
2. Phone screenshots per viewport (or with fixed nav hidden), and the last block never under the tab bar.
3. Split vendor code (React, the router, Supabase, Radix, TanStack Query) into its own chunk.

---

## Part 5: Tests and checks

- **Unit tests:** duration parse and format, uniform total maths, package fill with price per ad, the rounding split in the switch (sum unchanged), `FormOverlay` choosing drawer or sheet by width.
- **Database tests:**
  - triggers keep `ad_count`, `ads_delivered` and `total_price` right when rows are inserted, updated or deleted in itemized mode
  - the triggers do nothing in uniform mode
  - `set_ads_mode` both ways
  - views recreated with grants, `anon` denied
  - a second user can't see or edit another user's `project_ads`
- **`verify.mjs`** at **390, 768, 1280, 1440 and 1920 px**, light and dark:
  - create a project from the full page in uniform mode
  - switch to itemized, edit two ads to different prices, mark one delivered
  - switch back (confirm shown)
  - add a payment from the drawer
  - check the Clients counts update without a reload
- **Layout assertions in `verify.mjs`:**
  - at ≥ 1280 px, the main content width is ≥ 1000 px
  - at ≥ 1024 px, no form overlay is narrower than 560 px
  - no form label is under 13 px at laptop widths
  - the last card's bottom is above the tab bar at 390 px
- **Grep check, as before:** no native controls or browser dialogs.

## Owner steps (put in the report)

1. Run `supabase/upgrade-stage-2.5.sql` in the SQL Editor.
2. Test on the laptop (1920 px) and an iPhone:
   - new project, with both ad modes
   - edit from a drawer
   - add a payment

## Stop and report

Write `docs/STAGE-2.5-REPORT.md` with:
1. Part 1: each root cause fixed, with before and after screenshots of the **same screen at 1920 px**.
2. Files added or changed, plus the new migration and upgrade file.
3. Deviations, and why.
4. Owner steps, copy-paste ready.
5. Results: `npm run build` (chunk sizes), `npm test`, `verify.mjs`, the contrast script, the grep check.
6. Screenshots in `docs/screenshots/stage-2.5/`, at **390, 768, 1280, 1440 and 1920 px**, light and dark:
   - project detail: uniform, itemized and empty
   - new project page
   - a drawer (payment)
   - a drawer (itemized ads editor)
   - clients list
   - client detail
   - settings (packages)
   - home
   - `/dev/ui` Layouts section
7. Open questions.
