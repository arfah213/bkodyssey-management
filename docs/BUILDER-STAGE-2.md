You are the builder for **Bkodyssey**, a private client-management web app. Stage 1 (foundation) is done and was approved with conditions. This prompt covers **stage 2: clients and projects**. An architect reviews your work against the spec when you finish.

## Read first
1. `docs/PLAN.md`: the source of truth (sections 4, 5 and 6 matter most for this stage). Section 6.1 has new token values since stage 1.
2. `docs/STAGE-1-REVIEW.md`: the review of your stage 1. Section B lists the fixes you do first.
3. `docs/STAGE-1-REPORT.md`: what you built last time.

If anything here conflicts with PLAN.md, stop and ask. Don't guess.

## Before you start: check these
- **`.env.local` exists with the real Supabase URL and anon key**, and the owner has confirmed the Supabase setup and the RLS check (review section A).
  - If not, stop and ask the owner. Don't build stage 2 against the mock alone.
- Run `node -v`.
  - **If it's 22 or higher:**
    - update the libraries you held back for Node 20 (React Router, Vitest and the rest) to current stable versions
    - set `"engines": { "node": ">=22" }` in `package.json`
    - tell the owner to set Vercel's Node version to match
  - **If it's still 20:** keep the current versions and say so in the report.

## Hard rules (same as stage 1, plus two)
1. **No git.** No `git init`, no commits, no GitHub, until the owner explicitly says so.
2. **Only build stage 2.**
   - No Reminders page logic, no Home summary or stats, no reports or exports. Those are stages 3 and 4.
   - Home, Reminders and Reports stay as placeholders.
3. **Never put the Supabase service-role key** anywhere. The frontend uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. **Ask before deleting or overwriting** anything you didn't create in this stage. There's no version history.
5. **Don't edit `docs/PLAN.md`.** If you think it's wrong, say so in your report.
6. **Design:** follow PLAN.md section 6 ("Studio Paper") exactly.
7. **Never skip custom UI.** Use only the components in `src/components/ui/`.
   - No native `<select>`, no `<input type="date">`, no default checkboxes, no visible file inputs.
   - No `alert()`, `confirm()` or `prompt()`, and no default focus outlines.
   - If a screen needs a component that doesn't exist, add it to `src/components/ui/` **and** to `/dev/ui` first, in all states and both themes.
8. **No Supabase calls inside components.** All data access goes through TanStack Query hooks in `src/lib/queries/`.
9. **Database changes go in new migration files only.** Never edit the stage 1 migrations. Regenerate `supabase/setup.sql` and tell the owner exactly which new SQL to run on the existing project.

---

## Part 1: Fixes from the stage 1 review (do these first)

1. **Contrast tokens.** Update `tokens.css` to PLAN.md §6.1:
   - light `--text-subtle` `#75726A`
   - light `--success` `#297C4E`
   - light `--neutral` `#716E67`
   - light `--danger` `#C23F2E`
   - dark `--neutral` `#868C94`

   `node scripts/contrast.mjs` must report **0 fails**.
2. **Segmented control** must never overlap its labels. Segments keep their padding. It must work in a 160 px wide container; add that case to `/dev/ui`.
3. **Off-state contrast.** Switch track (off), unchecked checkbox and unselected radio borders need **3:1** against their background in both themes (PLAN §6.1). Add a `--control-border` token if `--border` is too faint, and add these pairs to the contrast script.
4. **After sign-in, go to `state.from`** if present (only same-app paths), otherwise `/`.
5. **New migration `…000004_function_grants.sql`.** It revokes `execute` on `public.local_today()`, `public.set_updated_at()` and `public.set_script_version()` from `anon` and `public`, and grants what `authenticated` needs so inserts and updates still work. Prove it with a test.
6. **Route-level code splitting.** Lazy-load each route component, with a skeleton as the Suspense fallback. Report the main-chunk size before and after.
7. **`app_settings` row.** After sign-in, make sure the owner's row exists (insert if missing; `owner_id` is unique). Build a `useSettings()` hook for reading and updating it.

---

## Part 2: Stage 2 features

### 2.1 Database additions (new migration `…000005_overviews.sql`)

**Add `is_billable` to `project_overview`.**
- `is_billable` = `stage in ('accepted','in_production','delivered','revisions','completed')`.
- Don't use enum comparisons like `stage >= 'accepted'`: `refused` and `cancelled` sort after `completed`.
- A completed project that is still unpaid **is** billable.

**New view `client_overview`** (`security_invoker = true`, `anon` revoked, `authenticated` select). It holds each client's columns plus:
- `active_projects`: count of projects where `is_active`
- `total_projects`
- `balance_due`: sum of `balance` where `is_billable and balance > 0`
- `last_activity_at`: greatest of the client's and its projects' `updated_at`
- `all_refused`: the client has at least one project, and every project is `refused` or `cancelled`

**Indexes:** if the search queries below don't use the trigram index, add or change indexes so they do. Show the `explain` output in your report.

### 2.2 Data layer (`src/lib/queries/`)

- One file per area: `clients.ts`, `projects.ts`, `packages.ts`, `scripts.ts`, `payments.ts`, `revisions.ts`, `settings.ts`. Use typed query keys.
- Mutations invalidate exactly what they affect. For example, a payment invalidates that project, `project_overview` for it, and the client's `client_overview` row.
- Optimistic updates for quick toggles: stepper, mark revision done, stage change. Roll back on error, with a toast.
- Errors show a toast in plain words ("Couldn't save the payment. Check your connection and try again."), never a raw Postgres message. Log the real error to the console in development only.
- When the device is offline (`navigator.onLine` is false), show a slim banner: "You're offline. Changes won't save until you're back online." Disable save buttons, using the button's disabled state with a reason.

### 2.3 Clients list (`/clients`)

- **Search** over name, business name and phone:
  - debounced 250 ms, stored in the URL (`?q=`)
  - matches partial text, case-insensitive
  - phone search ignores spaces, dashes and a leading `0` or `+92`
- **Filter chips** with counts, stored in the URL (`?filter=`):

  | Chip | Shows |
  |---|---|
  | **Active** (default) | `active_projects > 0`, plus clients with no projects yet |
  | **Has balance** | `balance_due > 0` |
  | **Refused** | `all_refused` |
  | **All** | Every client |

- **Sort:** last activity first, with a sort menu: last activity, name A–Z, balance high–low.
- **Row:**
  - avatar (initials), name, business name
  - "2 active projects"
  - a balance badge if `balance_due > 0` (`Rs 45,000`, in the info color)
  - trailing WhatsApp / Call icon buttons that don't open the row
- **Laptop:** a table with columns name, business, phone, active projects, balance due, last activity.
- **Large lists:** load 50 at a time with infinite scroll (a "Load more" button as a fallback). The list must feel instant with 500 clients. Seed 500 fake clients locally to test this; see 2.10.
- **Empty states:**
  - no clients yet: "Add your first client", with the action
  - no search results: "No clients match "…"", with "Clear search"

### 2.4 Floating + button

- On Home and Clients (phone): a floating + button above the tab bar, clear of the safe area. It opens a menu: **New client** / **New project**.
- On laptop: a "New" button in the page header with the same menu.

### 2.5 Client form (new + edit)

- **Fields:** name ★, business name, phone, WhatsApp ("Same as phone" switch, on by default), email, Instagram, city, notes.
- **Phone input:**
  - formats Pakistani numbers as you type (`0319 1234567`)
  - stores what was typed (trimmed)
  - `format.ts` handles `tel:` and `wa.me` normalization (stage 1 tests)
- **Duplicate warning:** if the phone matches an existing client, show an inline warning with a link to that client. It doesn't block saving.
- **Opens as:** a bottom sheet on phone, a dialog on laptop.
- **Unsaved changes:** confirm before closing with unsaved changes. This covers swipe-down, X, Escape, back button and route change, plus `beforeunload` for tab close.
- **After creating a client:** go to the client detail page, with a toast "Client added".

### 2.6 Client detail (`/clients/:id`)

- **Contact card:**
  - name, business, city
  - buttons: Call (`tel:`), WhatsApp (`https://wa.me/<normalized>`), Email (`mailto:`), shown only when there's a value
  - Instagram as a link
- **Notes**, with edit.
- **Projects list:**
  - each row shows title (or "Project #n"), stage pill, delivery due date, balance
  - order: active first by due date, then the rest by last update
  - a "New project" button, with this client pre-selected
- **"⋯" menu:**
  - Edit client
  - Delete client: a confirm dialog that states how many projects, payments and files will be deleted. Delete the Storage files first, then the client (the cascade handles the rows).

### 2.7 Project form (new) and project detail (`/projects/:id`)

**New project form:**
- **Client:** a combobox with search. The last item, "Create new…", opens the client form inline; after saving, that client is selected.
- **Package:** a select listing active packages, plus "Custom". Picking a package fills `ad_count` and `total_price`; both stay editable. Changing package later asks before overwriting edited values.
- **Also on the form:** title, requirement, ad types and platforms (multi-select chips), ad count, duration, stage (default `inquiry`), delivery due date, total price, discount, notes.
- **After saving:** go to the project detail page.

**Project detail:** follow the 8 sections in PLAN.md §5.
- Phone: a single column.
- Laptop: two columns.
  - Left: requirement, scripts, revisions, notes.
  - Right: payments, schedule & delivery, client's product.
- **Each section has its own Edit button**, which opens a sheet or dialog with only that section's fields.

**Header**
- Title, client name (links to the client), Call / WhatsApp buttons.
- **The stage pill opens a select.** Changing stage applies these rules:
  - **`accepted`:** if `deal_locked_on` is empty, fill it with today, and show a toast with Undo.
  - **`delivered`:** if `delivered_on` is empty, fill it with today. If `ads_delivered < ad_count`, ask: "Mark all 5 ads as delivered?"
  - **`refused`:** open a small dialog for `refusal_reason` (optional).
  - Any stage can be set from any stage. There's no forced order.
- **"⋯" menu:**
  - Edit title
  - Delete project: a confirm dialog with counts. Delete Storage files first.

**Requirement**
- Package name, or "Custom".
- Ad types and platforms as chips, count, duration, requirement text.

**Scripts**
- Versions are listed newest first. Each shows:
  - "v2"
  - sent date, or "Not sent"
  - the first 3 lines of text with "Show more"
  - an attached file chip; tapping it opens a signed URL valid for 60 s, in a new tab
- **Add script:** text (textarea) and/or file, both optional; sent date; notes.
  - Upload path: `<owner_id>/<project_id>/<uuid>-<sanitized filename>`.
  - Show upload progress. Validate size and type in the browser before uploading, matching the bucket limits.
- **First script with a sent date while the stage is `inquiry`:** ask "Move this project to Script sent?" (Yes / Keep as inquiry).
- **Edit and delete a script.** Delete removes its file. Replacing the file removes the old one.

**Payments**
- **Summary row:** net price, paid, balance, payment-status pill.
  - Statuses: no price / unpaid / advance paid / paid.
  - Use the view's values; don't recalculate in the UI.
- **Payment log:** date, amount, kind, method, reference. Newest first.
- **Add payment:**
  - fields: amount ★ (Rs amount input), paid on (default today), kind, method, reference ("Invoice or transaction number"), notes
  - a **"Pay remaining balance"** shortcut that fills the amount with the current balance and sets kind to `final`
- **Overpayment:** if the amount makes paid > net price, show an inline warning. It doesn't block saving.
- Edit and delete payments, with a confirm on delete.

**Client's product**
- Status as a segmented control: Not needed / Awaiting / Received / Returned.
- Dates that appear when relevant:
  - expected on (Awaiting)
  - received on (Received or Returned)
  - returned on (Returned)
- Switching to Received or Returned fills that date with today if it's empty.

**Schedule & delivery**
- Date pickers for deal locked, shoot, delivery due and delivered.
- The "ads delivered" stepper is capped at `ad_count` (no cap if `ad_count` is empty). It shows "3 of 5 delivered" with a progress bar.
- **Soft warnings, inline, never blocking:**
  - delivered before deal locked
  - delivery due in the past while not delivered

**Revisions**
- An open list, then a done list.
- **Add revision:** requested on (default today), details.
- "Mark done" sets `done_on` to today, with Undo in the toast.
- Edit and delete.

**Notes**
- A plain textarea that autosaves 800 ms after typing stops, with a subtle "Saved" indicator.

### 2.8 Settings additions

- **Packages:**
  - A list of all packages (active first) with name, ads and price.
  - Add and edit in a sheet or dialog: name ★, description, ad count, price.
  - Active switch: inactive packages are hidden from pickers but still shown on old projects.
  - **Delete is allowed only if no project uses the package.** Otherwise offer "Deactivate" instead.
- **Follow-up after:** a stepper from 1 to 30 days, saved to `app_settings`.
- **Report header name** (default "Bkodyssey") and **report footer** (textarea), saved to `app_settings`.
- **Keep from stage 1:** theme, signed-in email, sign out, version.
- "Export everything" is stage 4. **Don't add it yet.**

### 2.9 Validation and formatting

- One zod schema per form, in `src/lib/schemas/`.
  - **Only the ★ fields are required.**
  - Money: ≥ 0, max 2 decimals. Discount: ≥ 0 (warn if it's more than the price; don't block).
  - Ad count and ads delivered: whole numbers ≥ 0.
  - Email: validated only if filled.
  - Trim strings, and save empty strings as `null`.
- **Display formats:**
  - money: `Rs 125,000`
  - dates: `17 Dec 2026`
  - relative labels where useful: "Today", "Tomorrow", "2 days late"
- **Dates are `date` values (YYYY-MM-DD).** Never convert through `Date` objects in UTC. Use local-date helpers and test them.

### 2.10 Tests and checks

- **Unit tests (Vitest):**
  - stage-change side effects (a pure function that returns the patch)
  - phone search normalization
  - zod schemas (required, optional, empty → null)
  - package prefill and the overwrite check
  - date helpers
  - the "same as phone" WhatsApp logic
- **Database tests:** `client_overview` and `is_billable`.
  - Billable includes completed.
  - Refused and cancelled are never billable.
  - `all_refused` is correct.
  - A second user sees nothing in either view.
- **`scripts/seed-dev.mjs`:** creates 500 clients, 800 projects, payments, scripts (text only) and revisions in **your own signed-in account**, with a clear `[seed]` marker in notes. Also add `--remove`, which deletes only marked rows.
  - It runs only when the owner runs it.
  - Write the commands in the report.
  - **Don't run it against the owner's data without asking.**
- **Extend `scripts/verify.mjs`** to cover these flows at 390 px and 1280 px, in light and dark:
  - create client → create project → add payment → add script with file → change stage → mark revision done → delete project
- **Grep check, in the report:** no `<select`, `type="date"`, `type="checkbox"`, `alert(`, `confirm(` or `prompt(` in `src/`, other than hidden inputs inside `ui/`.

---

## What the owner does (put in the report)

1. Run the new SQL (the exact file or snippet) in the Supabase SQL Editor.
2. If Node was upgraded: set the Node version in the Vercel project settings.
3. **Optional:** seed test data, then remove it.
4. Open the app on one iPhone (`npm run dev -- --host`, same Wi-Fi) and try adding a client and a payment.

## Stop and report

When stage 2 is done, **stop**, and write `docs/STAGE-2-REPORT.md` with:
1. **Part 1 fixes:** each of the 7, with proof (contrast output, before/after chunk sizes, the grants test).
2. **What you built:** files and folders, and new migrations.
3. **Deviations** from PLAN.md or this prompt, and why.
4. **Owner steps**, copy-paste ready.
5. **Test results:** `npm run build`, `npm test`, `node scripts/verify.mjs`, the contrast script, and the grep check.
6. **`explain` output** for the client search query with 500 seeded clients.
7. **Screenshots** in `docs/screenshots/stage-2/`, light and dark, phone (390) and laptop (1280):
   - clients list (with data, empty, no results)
   - client detail
   - new project form (phone sheet + laptop dialog)
   - project detail (every section filled)
   - add payment
   - stage change to refused
   - delete confirm
   - packages in Settings
   - offline banner
   - any new `/dev/ui` components
8. **New components** added to `src/components/ui/` and `/dev/ui`, if any.
9. **Open questions.**
