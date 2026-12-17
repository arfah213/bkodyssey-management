# Bkodyssey — Client Management Web App: Architecture Plan

Status: **Draft for approval** · Owner: production-house management (single user) · Platform: **website** (frontend only, Supabase direct, no custom backend)

This is the spec the builder works from. The architect reviews every build stage against it.
Anything not written here is the builder's call, as long as it does not contradict this document.

> **Change log:** v2 moves the platform from a native iOS app (Expo) to a website. Requirements are unchanged.

---

## 1. Product summary

A private web app for one person to track production-house clients who order promotional ads:
who they are, what they want, the script sent, whether they accepted, payments, the product they
send in, shoot, delivery, revisions. A **Reminders page** shows what needs attention (no notifications).
A **Home page** shows a summary and stats. **Reports** export as PDF and Excel for the owner, their
boss and the team.

It is used mostly on **iPhone (Safari)**, so it's built **mobile-first**, and it also works properly on a laptop browser.
It is installable to the iPhone home screen (PWA), so it opens full-screen with its own icon. No App Store and no Apple fees. **Android phones (Chrome, Samsung Internet) are supported too** (stage 5.5), installed the same way.

### Decided
| Topic | Decision |
|---|---|
| Platform | Website: single-page app in the browser. Talks to Supabase directly. **No custom backend or server code.** |
| Users | One user. Signs in once per device with email + password and stays signed in. No sign-up screen. |
| Devices | Any browser. Primary: both iPhones (added to home screen). Also Android phones (installed from Chrome) and laptop. All see the same data. |
| Notifications | **None.** The Reminders page replaces them. |
| Data model | Client and Project are separate: one client can have many projects. |
| Scripts | Text and/or file, both optional. Multiple versions per project. |
| Packages | Predefined packages managed in Settings, plus custom (non-package) projects. |
| Currency | **PKR (Rs) only.** No currency field anywhere. No tax. Invoice / transaction number stored on each payment. |
| Revisions & shoot date | Tracked. |
| Follow-ups | "Script sent, no reply" shows on the Reminders page. |
| Reports | Weekly, monthly, custom range. PDF + Excel, generated in the browser. Branded with name and logo. |
| Import | None. Start empty. |
| Brand | App name **Bkodyssey**. Logo and banner supplied in `assets/brand/`. |
| Hosting | **Vercel, free plan.** Deployed from the local folder with the Vercel CLI. |
| Database plan | **Supabase free plan.** Backups are manual: Settings → Export everything, which shows the last backup date. |
| Version control | **No git repository** until the owner says so. The builder must not run `git init` or connect GitHub. |

---

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Build | **Vite** + **React** + **TypeScript** | Static SPA, so no server is needed. Fast dev on Windows. |
| Routing | **React Router** | Client-side routes. The host rewrites all paths to `index.html`. |
| Backend | **Supabase**: Postgres, Auth (email/password), Storage (script files), called directly from the browser with `@supabase/supabase-js` | "No backend" means Supabase's own API plus **Row Level Security** is the backend |
| Data fetching | **TanStack Query** | Caching, refetch on focus, optimistic updates |
| Forms | `react-hook-form` + `zod` | Validation without making fields required |
| Dates | `date-fns` | Today/tomorrow/this-week bucketing, ranges |
| Styling | **Tailwind CSS** with the theme tokens from section 6, plus **Radix UI** headless primitives (dialog, popover, select, tabs), **Lucide** icons, and the **Archivo** variable font self-hosted with `@fontsource-variable/archivo` | Accessible behavior. The look is entirely ours, with no default component-kit styling. |
| PDF | **jsPDF** + **jspdf-autotable**, lazy-loaded on the Reports page | Branded multi-page tables in the browser |
| Excel | **ExcelJS**, lazy-loaded | Real `.xlsx` with header styling and column widths. Matters, since the boss and team read these. |
| Download / share | Browser download. On iPhone, `navigator.share({ files })` when available (opens the share sheet for WhatsApp, Files, email), with download as the fallback | |
| PWA | `vite-plugin-pwa`: manifest, icons, app-shell caching only | Home-screen icon and full-screen launch on iPhone |
| Calls/WhatsApp | Plain links: `tel:`, `https://wa.me/<number>`, `mailto:` | |
| Tests | **Vitest** | Pure logic: reminder rules, payment status, report stats, date bucketing |

**Out of scope:** notifications, custom server or API, Supabase Edge Functions, multi-user/team accounts, offline editing (the app needs a connection; only the app shell is cached), tax, per-client invoices, data import.

---

## 3. Security model

There's no backend, so **the database rules are the only security**. The Supabase URL and anon key are public: anyone can read them from the site's JavaScript. That's normal and safe **only** with RLS done right.

- Supabase Auth with **email + password**. Create the one user in the Supabase dashboard, then **turn off sign-ups** (Auth → Providers → Email → disable "Allow new users to sign up").
- **Row Level Security ON for every table, with no exceptions.** Every row carries `owner_id uuid not null default auth.uid()`. Every policy is for `authenticated` only, with `owner_id = auth.uid()` for select, insert, update and delete. The `anon` role gets no policies.
- Views use `security_invoker = true` so RLS applies through them.
- Storage bucket `scripts` is **private**. Object paths are `<owner_id>/<project_id>/<file>`, with a matching storage policy. Files open through short-lived signed URLs.
- `.env` holds only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. **The service-role key must never appear in the frontend, the repo, or the hosting settings.**
- In Supabase Auth URL settings, set the Site URL and redirect URLs to the production domain.
- Session persists in the browser's local storage (supabase-js default). Sign out in Settings clears it.
- **Hosting headers:**
  - `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`)
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - a Content-Security-Policy that allows only self plus the Supabase project URL
- The site must not be indexed: `robots.txt` disallows all, plus `<meta name="robots" content="noindex">`.
- **Stage 1 review gate:** with the anon key and no session, a direct REST call to each table must return nothing. A second test user must also see nothing.

---

## 4. Data model (Postgres)

All tables have `id uuid pk default gen_random_uuid()`, `owner_id uuid not null default auth.uid()`,
`created_at timestamptz default now()`, `updated_at timestamptz` (trigger-maintained).
**Only the fields marked ★ are required.** Everything else is optional, per the owner's request.
All money is `numeric(12,2)` in PKR, displayed as `Rs 125,000`.

### `clients`
| Field | Type | Notes |
|---|---|---|
| ★ name | text | Contact person |
| business_name | text | Brand / company |
| phone | text | Stored as entered. Normalized for `tel:` / `wa.me` (Pakistan `+92`; a leading `0` becomes `92`). |
| whatsapp | text | The UI uses phone if this is empty |
| email | text | |
| instagram | text | Handle or URL |
| city | text | |
| notes | text | |

### `packages`
| Field | Type | Notes |
|---|---|---|
| ★ name | text | e.g. "Starter – 2 Reels" |
| description | text | |
| ad_count | int | Default number of ads |
| price | numeric(12,2) | Rs |
| is_active | bool default true | Hidden from pickers when false, kept for history |

### `projects` (one deal / job for a client)
| Group | Field | Type | Notes |
|---|---|---|---|
| Link | ★ client_id | uuid → clients | `on delete cascade` |
| | title | text | e.g. "Eid campaign". UI falls back to "Project #n" |
| Requirement | package_id | uuid → packages, nullable | Null = custom |
| | requirement | text | What the client wants |
| | ad_types | text[] | Reel, Story, TV, YouTube, Post, Other |
| | platforms | text[] | Instagram, TikTok, YouTube, Facebook, TV, Other |
| | ads_uniform | bool default true | **true:** every ad has the same duration and price. **false:** each ad is its own row in `project_ads` (stage 2.5) |
| | ad_count | int | Copied from package, editable. When itemized, kept equal to the number of `project_ads` rows by trigger. |
| | ad_duration_sec | int | Uniform mode: the duration of each ad, in seconds (stage 2.5; replaces the free-text `ad_duration`, which stays in the table but is no longer used) |
| | ad_unit_price | numeric(12,2) | Uniform mode: the price of each ad. The total is `ad_count × ad_unit_price`. |
| Stage | stage | enum `project_stage` | See below |
| | refusal_reason | text | When stage = `refused` |
| | refused_on | date | Stage 3. A trigger sets it to today when the stage becomes `refused` and clears it when the stage moves away. Used by the metrics. |
| Dates | inquiry_on | date default today | |
| | deal_locked_on | date | Set when accepted |
| | follow_up_on | date | Manual override for the next follow-up |
| | shoot_on | date | |
| | delivery_due_on | date | |
| | delivered_on | date | Actual delivery date |
| Client's product | product_status | enum `not_needed`, `awaiting`, `received`, `returned` | |
| | product_expected_on | date | |
| | product_received_on | date | |
| | product_returned_on | date | |
| Delivery | ads_delivered | int default 0 | Shows "3 of 5 delivered". When itemized, kept equal to the number of delivered `project_ads` rows by trigger. |
| Money | total_price | numeric(12,2) | **Always the project's gross price; payments, balances and reports read only this.** Uniform: set from `ad_count × ad_unit_price` when both are filled (or typed directly, as when a package fills it). Itemized: the sum of `project_ads.price`, kept by trigger. |
| | discount | numeric(12,2) default 0 | |
| Other | notes | text | |

`project_stage` enum, in pipeline order:
`inquiry → script_sent → negotiating → accepted → in_production → delivered → revisions → completed`, plus `refused` and `cancelled`.
Stage can be set freely: no forced order. Setting `accepted` pre-fills `deal_locked_on` with today if it's empty. Setting `delivered` pre-fills `delivered_on`.

### `project_ads` (stage 2.5; used only when `projects.ads_uniform = false`)
| Field | Type | Notes |
|---|---|---|
| ★ project_id | uuid → projects | cascade, composite `(project_id, owner_id)` like other children |
| position | int | Order within the project |
| title | text | e.g. "Reel 1 – product". UI falls back to "Ad n" |
| ad_type | text | One of the project's ad types (Reel, Story, TV, YouTube, Post, Other) |
| platform | text | Optional |
| duration_sec | int | |
| price | numeric(12,2) | Rs |
| delivered_on | date | Null = not delivered |
| notes | text | |

Triggers keep `projects.ad_count`, `projects.ads_delivered` and `projects.total_price` in step with the rows **while the project is itemized**. RLS is the same as every other table.

### `scripts`
| Field | Type | Notes |
|---|---|---|
| ★ project_id | uuid → projects | cascade |
| version | int | Auto-increments per project (v1, v2…) |
| body | text | Optional |
| file_path | text | Optional. Storage path in `scripts` bucket. Max 25 MB; PDF, DOC/DOCX, TXT and images. |
| file_name | text | Original name for display |
| sent_on | date | Setting this on the first script moves an `inquiry` project to `script_sent` (UI suggests it; the user confirms) |
| notes | text | |

Deleting a script or project also deletes its files from Storage. The frontend does this, since there's no backend.

### `payments`
| Field | Type | Notes |
|---|---|---|
| ★ project_id | uuid → projects | cascade |
| ★ amount | numeric(12,2) | Rs |
| paid_on | date default today | |
| kind | enum `advance`, `partial`, `final` | |
| method | enum `cash`, `bank_transfer`, `jazzcash`, `easypaisa`, `cheque`, `card`, `other` | |
| reference | text | Invoice / transaction number |
| notes | text | |

### `revisions`
| Field | Type | Notes |
|---|---|---|
| ★ project_id | uuid → projects | cascade |
| requested_on | date default today | |
| details | text | |
| done_on | date | Null = open |

### `app_settings` (one row per owner)
`follow_up_after_days` (3), `last_backup_at` (timestamptz, set by "Export everything"), `business_name` ("Bkodyssey"), `report_footer` (text), `theme` (`system` / `light` / `dark`; also mirrored in local storage so the page themes before data loads, with no flash).

### View `project_overview` (`security_invoker = true`)
`projects` + client name/business + computed:
- `net_price = total_price - discount`
- `paid_total = sum(payments.amount)`
- `balance = net_price - paid_total`
- `payment_status`: `no_price` (no total set) · `unpaid` (paid 0) · `advance_paid` (0 < paid < net) · `paid` (paid ≥ net)
- `delivery_progress = ads_delivered / ad_count`
- `open_revisions` count
- `is_active` = stage not in (`completed`, `refused`, `cancelled`)
- `is_billable` = stage in (`accepted`, `in_production`, `delivered`, `revisions`, `completed`). Never use enum `>=` comparisons: `refused` and `cancelled` sort after `completed`.

### View `client_overview` (`security_invoker = true`, added in stage 2)
Each client's columns plus `active_projects`, `total_projects`, `balance_due` (sum of `balance` where `is_billable` and > 0), `last_activity_at`, and `all_refused` (at least one project, and every project is refused or cancelled).

Indexes: `projects(client_id)`, `projects(stage)`, `projects(delivery_due_on)`, `payments(project_id)`, `payments(paid_on)`, plus trigram index on `clients(name, business_name, phone)` for search.

All SQL goes in `supabase/migrations/` (Supabase CLI format) so the database can be recreated.
Generated TypeScript types (`supabase gen types`) are committed in `src/lib/database.types.ts`.

---

### Invoices (stage 6)

**`invoices`** (owner_id, RLS like every table):
- **Ids and links:**
  - `id`
  - `number` (text, unique per owner, never changes)
  - `client_id` and `project_id`, both optional, with composite foreign keys `on delete set null`
- **Dates and status:**
  - `issued_on` date, default `local_today()`
  - `status` is `issued` or `void`
- **Snapshot fields** (copied when created, so the invoice never changes when settings or the project change):
  - `bill_to`
  - `brand_name`, `tagline`
  - `discount` (≥ 0)
  - `includes` text[]
  - `responsibility`
  - `payment_method`, `account_name`, `account_number`
  - `footer`
- **Invoices are never deleted.** There's no delete policy; void one instead, so numbers are never reused. Deleting a client or project keeps its invoices.

**`invoice_items`:**
- `invoice_id`, `position`
- `description`, `details`
- `qty` (> 0) and `rate` (≥ 0)
- `amount` = qty × rate, generated

**`invoice_overview`** view (`security_invoker`): each invoice plus `subtotal` and `total` (subtotal − discount).

**Invoice number:**
- format `BKO-DDMMYY-XXXX`: the issue date, then 4 random characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`
- made only by the `create_invoice` database function
- retried if it ever clashes

**Rule:** an invoice linked to a project can be created only when the project `is_billable` (accepted or later). A blank invoice, filled in by hand, can be created anytime.

**`app_settings` additions** (the defaults for new invoices):
- `invoice_brand_name` ("BK ODYSSEY")
- `invoice_tagline` ("Digital Marketing & Video Production")
- `invoice_includes` (the 4 bullets from the reference)
- `invoice_responsibility`
- `invoice_payment_method`, `invoice_account_name`, `invoice_account_number` (empty until the owner fills them in)
- `invoice_footer` ("Thank you for choosing BK Odyssey.")

## 5. Screens

Navigation:
- **Phone:** bottom tab bar with **Home · Clients · Reminders · Reports · Settings**, plus a floating **+** (new client / new project).
- **Laptop (≥ 1024 px):** left sidebar with the same items. Lists become tables. The project detail opens in a two-column layout.

Every screen has its own URL, so the back button, refresh and bookmarks work: `/`, `/clients`, `/clients/:id`, `/projects/:id`, `/reminders?type=payment`, `/reports`, `/settings`.

### Sign in
Bkodyssey logo, tagline, email, password, "Sign in". Shown only when there is no session. No sign-up or forgot-password links (reset from the Supabase dashboard if ever needed).

### Home
- Greeting + date.
- **Today card** (ink, §6.4):
  - three main counts: deliveries due today (yellow), overdue items, payments pending
  - a secondary line: follow-ups due today, shoots today
  - every count links to Reminders with that filter on
- **No backup banner.** It was built in stage 4, and the owner had it removed (2026-12-17). Don't bring it back unless the owner asks. Backups live only in Settings.
- **Stats (this month, with a month switcher):** the metrics defined in "Metrics" below. *Outstanding now* and *Active now* don't depend on the month.
- **Up next:** the next 5 deadlines across all types.

### Clients
- Search (name, business, phone) + filter chips: Active, Has balance, Refused, All.
- Row: name, business, number of active projects, balance badge.
- **Client detail:** contact card with Call / WhatsApp / Email, notes, list of projects (stage pill, due date, balance), "New project".

### Project detail (revised in stage 2.5)
A dashboard for one job, not a form dump. Layout rules are in §6.11. Wireframes are in `docs/BUILDER-STAGE-2.5.md`.

1. **Header band:**
   - breadcrumb (Clients / client name)
   - large title
   - the stage as a select button
   - actions: Call, WhatsApp, ⋯
2. **Stage track:** the pipeline as a horizontal step track on laptop (inquiry → script sent → negotiating → accepted → in production → delivered → revisions → completed). On phone, a compact "Step 4 of 8 · Accepted". Refused and cancelled show as a single ended state.
3. **Key figures strip** (4 stat tiles): Total, Paid, Balance (with payment-status pill), Delivery due (with "in 14 days" or "2 days late").
4. **Main column:**
   - **Ads & requirement:** requirement text; ad types and platforms (labeled chip rows); a "Same duration and price for every ad" checkbox. When on: count × duration × price per ad = total. When off: a table of ads (title, type, platform, duration, price, delivered), with add, remove and reorder.
   - **Scripts**
   - **Revisions**
   - **Notes**
5. **Side column:**
   - **Payments:** summary, log, "Add payment"; price and discount edit in ⋯
   - **Schedule & delivery**
   - **Client's product**
   - **Client card:** contact, with a link to the client

Each block is a card with its own Edit action. Empty blocks are one line plus an action, never a large icon placeholder.

### New / edit forms (revised in stage 2.5)
- Nothing is required except the ★ fields in section 4.
- New project: choose a client (searchable, or create inline) → pick a package or "Custom" → ads (same-for-all switch, or per-ad rows).
- Picking a package fills count and price; both stay editable.
- Date inputs have "Today", "Tomorrow" and "Clear" shortcuts.
- **Where forms open, by size (§6.11):**

  | Form | Phone | Laptop |
  |---|---|---|
  | New project | Full-screen page (`/projects/new`) | Full page, two-column sections |
  | Section edits, payment, script, revision, client | Bottom sheet | Right-side drawer, 560 px wide |
  | Confirms | Centered dialog | Centered dialog, 440 px |

- Unsaved changes prompt before leaving.

### Reminders (no notifications)
A computed list, no table of its own.
- Time sections: **Overdue** (before today) · **Today** · **Tomorrow** · **This week** (day after tomorrow up to today + 6, rolling, not calendar) · **Later**.
- Filter chips (multi-select, stored in the URL): **Delivery due · Payment pending · Product not received · Follow-up · Revisions open · Shoot**.
- Each row: client, project, what's due, amount if money, and buttons **Call · WhatsApp · Mark done · Open**.
  - "Mark done" does the matching action, and always confirms first:

    | Item | What "Mark done" does |
    |---|---|
    | **Delivery** | One RPC: set `delivered_on`, optionally tick every remaining ad, and optionally move the stage to `delivered` |
    | **Payment** | Opens Add payment with the remaining balance and kind `final` filled in. You confirm by saving. |
    | **Product** | Status `received`, received today |
    | **Follow-up** | Follow up again in 1, 3 or 7 days (sets `follow_up_on`), or update the stage |
    | **Revision** | `done_on` today |
    | **Shoot** | No "Mark done". It drops off after the shoot day. |


Rules for each item (only projects where `is_active`, **except Payment pending**, which uses `is_billable` so that completed-but-unpaid projects still show):

| Type | Shows when | Due date used |
|---|---|---|
| Delivery due | `delivered_on` is null and `delivery_due_on` is set | `delivery_due_on` |
| Payment pending | `balance > 0` and `is_billable` (includes `completed`) | `delivered_on` if delivered, else `delivery_due_on`, else today |
| Product not received | `product_status = awaiting` | `product_expected_on`, else today |
| Follow-up | stage in (`script_sent`, `negotiating`) | `follow_up_on`, else latest script `sent_on` + `follow_up_after_days`, else today (labeled "No follow-up date") |
| Revisions open | open revision exists (one item per project, counting them) | oldest open `requested_on` + 2 days |
| Shoot | `shoot_on` ≥ today (a shoot drops off once its day has passed; it is never overdue) | `shoot_on` |

"Today" uses the device's local date. All `date` columns are dates without time, so there are no timezone shifts.

### Invoices (stage 6)
- **The PDF copies `docs/reference/invoice-reference.pdf` exactly** (same fonts, colors, sizes, positions and structure), with one addition: **the logo before "BK ODYSSEY"**. Exact measurements are in `docs/BUILDER-STAGE-6.md`; where they differ from the reference by under 1 pt, the reference wins (stage 6 review).
- **Two ways to start:**
  - **From a project:** pick a client, then a project. Only accepted-or-later projects can be picked; the rest show "Available once the deal is accepted". Bill to, line items, discount and total are filled in from the project, and everything stays editable.
  - **Blank:** every field filled in by hand.
- **Where:**
  - a list page, `/invoices`
  - an "Invoices" card on the project page, with "Create invoice"
  - "New invoice" in the New menu
  - Laptop (≥ 1024 px): a sidebar item. Phone and tablet (tab bar): the Reports tab gets two segments, Reports · Invoices.
- **Void is final.** A void invoice can't be edited or un-voided, and its items can't change. The database enforces this, not only the app (stage 6 review).
- **Saving:** creates the number and stores the snapshot. The PDF then uses the same two-step Create, then Share / Download as Reports.
- **File name** follows the reference: `BK_Odyssey_Invoice_<qty>_Videos_<total>_<YYYYMMDD>.pdf`.

### Metrics (shared by Home and Reports)
One database function, `period_summary(p_from date, p_to date)` (`security invoker`), returns these. Home calls it for a month, and Reports for any range. **Nothing else calculates them.**

| Metric | Definition |
|---|---|
| Inquiries | projects with `inquiry_on` in range |
| Scripts sent | scripts with `sent_on` in range |
| Accepted | projects with `deal_locked_on` in range |
| Refused | projects with `refused_on` in range |
| Conversion | accepted ÷ (accepted + refused); empty when both are 0 |
| Delivered | projects with `delivered_on` in range, split into on time (`delivered_on ≤ delivery_due_on`), late, and no due date |
| Collected | sum of `payments.amount` with `paid_on` in range |
| Outstanding now | sum of `balance` where `is_billable` and > 0 (not range-based) |
| Active now | count where `is_active` (not range-based) |

### Reports
- Range: **This week** (Monday to Sunday) · **This month** · **Last month** · **Custom** (two date pickers, at most 366 days). Both ends are included.
- Format: **PDF** or **Excel**.
- **Two steps, because iPhone only allows sharing straight after a tap:**
  1. "Create report" builds the file.
  2. Then "Share" (when the device supports sharing files) and "Download" buttons appear.
- On-page preview of the summary numbers and table row counts before export. It shows the same numbers the file will contain.

Contents:
- **Header:** Bkodyssey logo + name, range, generated date.
- **Summary:** inquiries received, scripts sent, accepted, refused (with conversion %), deliveries (on time / late / no due date), money collected, money outstanding, active projects. **It comes from `period_summary` only** (see "Metrics").
- **Projects table:** projects with `inquiry_on`, `deal_locked_on` or `delivered_on` in range, with client, package, ads, stage, those dates, net price, paid, balance.
- **Payments table:** payments with `paid_on` in range (date, client, project, kind, method, reference, amount).
- **Outstanding balances:** all `is_billable` projects with balance > 0, whatever the range.

Excel has the same content as separate sheets: Summary, Projects, Payments, Outstanding.
File names look like `Bkodyssey-Report-2026-12-01_to_2026-12-31.pdf`.

**Totals must agree:**
- the Payments table total = Collected
- the Outstanding table total = Outstanding

Tests check both.

### Settings
- Theme (System / Light / Dark).
- Packages (add, edit, deactivate).
- Follow-up after N days.
- Report header name + footer text.
- Export everything, with "Last backup: <date>" shown. It's a full Excel backup:
  - one sheet per table, with every column including ids, so the data could be restored by hand
  - a "Files" sheet listing script file paths
  - a "Read me" sheet with the export time and row counts
  - it pages through every table, because Supabase returns at most 1,000 rows per request
  - `last_backup_at` is set only after the file was created successfully
  - file name `Bkodyssey-Backup-2026-12-17.xlsx`
- Signed-in email + Sign out.
- App version.

---

## 6. Design theme: "Studio Paper" (decided — builder follows exactly; architect reviews)

**Idea:** warm paper-white surfaces, one dark signature card that echoes the logo, and the brand yellow kept for the few things that matter.
It's calm, flat and modern, and recognisably Bkodyssey without the logo on screen.

### 6.1 Color tokens

Define these as CSS variables (light on `:root`, dark on `[data-theme="dark"]`), exposed through Tailwind's theme. Components use tokens only, never raw hex.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAF8F3` | `#0A0E16` | Page background |
| `--surface` | `#FFFFFF` | `#141A25` | Cards, sheets, dialogs, inputs |
| `--surface-nav` | `#FFFFFF` | `#0F141E` | Tab bar, sidebar |
| `--border` | `#E7E2D7` | `#222A37` | Hairlines, row dividers, card borders |
| `--text` | `#16181D` | `#ECEAE4` | Primary text |
| `--text-muted` | `#6E6B64` | `#9AA0A8` | Labels, secondary text, inactive icons |
| `--text-subtle` | `#75726A` | `#7D838C` | Placeholders, inactive tab labels |
| `--brand` | `#FCD50F` | `#FCD50F` | Primary button fill, active tab marker, the one key number |
| `--on-brand` | `#020712` | `#020712` | Text/icons on yellow |
| `--ink` | `#020712` | `#141A25` | Signature card background (in dark it also gets a `--border` hairline) |
| `--on-ink` | `#F2F0EA` | `#ECEAE4` | Text on the signature card |
| `--on-ink-muted` | `#A9AEB6` | `#9AA0A8` | Labels on the signature card |
| `--danger` | `#C23F2E` | `#F07A66` | Overdue, destructive actions |
| `--info` | `#2F5FB8` | `#7FA6F0` | Payment pending, follow-up |
| `--success` | `#297C4E` | `#5FC48C` | Paid, delivered, done |
| `--neutral` | `#716E67` | `#868C94` | Refused, cancelled |

For tinted backgrounds (a rare badge or banner), use the status color at 10–12% opacity with the full status color as text.

**Color rules**
- **Yellow is scarce.** At most one yellow-filled primary button per screen, plus the active tab and the single headline number on the signature card. No yellow section backgrounds, borders or large areas.
- **Never yellow text on a light background.** Yellow text is only allowed on ink/dark.
- **Status is shown as an 8 px dot + text label** in lists. Pills and badges are used only on the project header (stage) and the payment status.
- **Pending is blue, not orange or yellow,** so it never competes with the brand.
- Every color pair meets WCAG AA (4.5:1 for body text). The builder verifies each pair.
- Four light tokens and one dark token were darkened slightly after the stage 1 contrast check (2026-12-17) so every pair passes AA, including status text on its 10% tint.
- Controls whose state is shown only by a border or track (unchecked checkbox, unselected radio, switch in the off position) need 3:1 against their background (WCAG 1.4.11). Add a `--control-border` token for these if `--border` is too faint.

### 6.2 Typography

- **One family: Archivo** (Google Fonts, variable, self-hosted via `@fontsource-variable/archivo` so there's no third-party request).
- **Display style:** `font-stretch: 125%` (expanded), weight 500, slight tracking (`0.02em`). Used for page titles, the greeting and big numbers. This matches the "BK ODYSSEY" lettering on the banner.
- **Text style:** normal width (100%), weights 400 and 500 only. No bold 700 anywhere.
- **All numbers** (money, counts, dates in tables) use `font-variant-numeric: tabular-nums`.
- **Sentence case** everywhere ("New project", not "New Project"). No all-caps, except the wordmark itself.

| Style | Size / line height | Weight | Width |
|---|---|---|---|
| Page title | 22 / 28 | 500 | 125% |
| Big stat | 26 / 30 | 500 | 125% |
| Section label | 12 / 16 | 400, `--text-muted` | 100% |
| Body / row title | 15 / 22 | 500 (titles), 400 (body) | 100% |
| Secondary line | 13 / 18 | 400, `--text-muted` | 100% |
| Input text | 16 / 22 | 400 | 100% (16 px stops iOS zoom) |
| Tab label | 11 / 14 | 400 | 100% |

### 6.3 Shape, spacing, depth

- **Radius:** 10 px for inputs and buttons, 12 px for cards, 16 px for the signature card and sheets, full circle for avatars and dots.
- **Borders:** 1 px `--border` hairlines (0.5 px on retina where supported). **No shadows**, except a subtle one on floating sheets and dialogs, plus focus rings.
- **No gradients, glassmorphism, blur, glow, illustrations or emoji.**
- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32. Screen side padding 16 px (phone), 32 px (laptop). 24 px between sections.
- **Lists are plain rows** separated by hairlines, not cards inside cards.
- **Icons:** Lucide, 1.75 px stroke, 18–20 px, `--text-muted` unless active.

### 6.4 Signature elements

- **"Today" card** on Home: `--ink` background, 16 px radius.
  - Shows three counts side by side (deliveries, overdue, payments).
  - Only the first count is yellow; the rest use `--on-ink`.
  - Tapping a count opens Reminders with that filter.
- **Primary button:** `--brand` fill, `--on-brand` text, 10 px radius, 48 px tall on phone.
- **Secondary button:** `--surface` with a `--border` outline. **Ghost button:** text only.
- **Active tab:**
  - Light theme: `--text` icon and label with a 2 px yellow underline.
  - Dark theme: yellow icon and label.
- **Avatar / initials:** ink circle with yellow initials (light), yellow circle with ink initials (dark), in Archivo expanded.

### 6.5 Light and dark

- Light is the default. Settings offers System / Light / Dark.
- The theme is applied before first paint (inline script in `index.html` reading local storage), so there's no flash.
- Dark theme is not an inverted light theme: the signature card becomes a raised `--surface` card with a hairline. Yellow stays the same, and status colors switch to their dark values.
- Set `<meta name="theme-color">` to `--bg` for each theme, so the iPhone status bar matches.

### 6.6 Motion

- Short and functional only.
- 150–200 ms ease-out for sheets, dialogs and pressed states. No bouncy or decorative animation.
- Respect `prefers-reduced-motion`.

### 6.7 Mobile basics

- Tap targets ≥ 44 px.
- Respect iPhone safe areas (`env(safe-area-inset-*)`) in the tab bar and sheets.
- **Android Back button or back swipe:** closes the top drawer, sheet, dialog or picker first, and only then goes back a page (stage 5.5).
- **The on-screen keyboard never covers** a sheet's or drawer's Save button.
- **Smallest supported width: 360 px** (common Android phones). Nothing scrolls sideways there.
- Inputs ≥ 16 px font so iOS Safari doesn't zoom in.
- Number inputs use `inputmode="decimal"`, phone inputs `inputmode="tel"`.

### 6.8 Logo and icons

**Brand references in `assets/brand/`:**
- `bkodyssey-logo-square.jpg` (150×150, mark on ink): the cleanest reference for the mark.
- `bkodyssey-banner.jpg` (960×480): wordmark "BK ODYSSEY" and the tagline "Maximizing your digital reach".
- `bkodyssey-logo-source.jpg` (770×759, mark in an ink circle on grey).

All supplied files are too small for icons:
- The builder redraws the "BK" mark as a vector (SVG), matching the square logo's geometry: yellow `#FCD50F` mark on ink `#020712`.
- From that SVG, generate the favicon, `apple-touch-icon` (180×180) and PWA icons (192, 512 and maskable 512).
- Use the same SVG on the sign-in page and in the report header.

### 6.9 Component completeness: no native or unstyled controls

**Every control is a custom component styled with the 6.1 tokens.** The builder may not skip a component, or fall back to the browser's default look, because it is "just a dropdown" or "just a date". Behavior and accessibility come from Radix primitives (keyboard, focus, ARIA). The look is ours.

**Not allowed anywhere in the UI:**
- a visible native `<select>`
- `<input type="date">`, `type="datetime-local"` or `type="month"`
- a default checkbox or radio
- a visible `<input type="file">` button
- `alert()`, `confirm()` or `prompt()`
- the browser's default focus outline
- unstyled scrollbars inside panels

Hidden native inputs underneath custom controls (for forms and accessibility) are fine.

**Required component set** (all in `src/components/ui/`):

| Group | Components |
|---|---|
| Buttons | Primary, secondary, ghost, destructive, icon button, button with loading state |
| Text entry | Text input, textarea (auto-grows), search input with clear button, **amount input** (Rs prefix, thousand separators while typing, `inputmode="decimal"`), **phone input** (`inputmode="tel"`, formats `0319 1234567`) |
| Choosing | **Select / dropdown** (single), **combobox with search** (client picker, package picker, with "Create new…" as the last item), **multi-select chips** (ad types, platforms), checkbox, radio group, switch, **segmented control** (theme, report range, PDF/Excel) |
| Dates | **Date picker:** custom calendar with Today, Tomorrow and Clear shortcuts. A popover on laptop, a bottom sheet on phone. Shows dates as `17 Dec 2026`. **Date range picker** for custom reports. |
| Files | **File upload:** drop zone on laptop, tap to choose on phone, progress bar, file chip with name, size and remove |
| Numbers | **Stepper** (−/+) for "ads delivered", capped at the ad count |
| Overlays | Dialog, **bottom sheet** (phone forms), **confirm dialog** (replaces `confirm()`), dropdown menu (row "⋯" actions), popover, tooltip, toast (success, error, undo) |
| Navigation | Tab bar, sidebar, page header with back button, tabs, filter chips (multi-select, with counts) |
| Display | Card, ink "Today" card, stat tile, list row (status dot, title, secondary line, trailing action), stage pill, payment-status pill, avatar/initials, progress ("3 of 5"), divider |
| States | Skeleton loaders (list rows, cards, stats), empty state (icon, line of text, action), inline error with retry, full-page error, spinner (only inside buttons) |

**Every interactive component has all of its states designed, in both themes:**
- default, hover (laptop), pressed, focused (a visible 2 px focus ring in `--info`)
- disabled, error (message under the field in `--danger`), loading where relevant

**Form fields** always have:
- a visible label (not just a placeholder)
- optional helper text
- an error slot, so the layout doesn't jump when an error appears

**Review gate:** a dev-only page, `/dev/ui`, shows every component above in every state, side by side in light and dark.
- It is excluded from production builds.
- The architect reviews this page.
- A component missing from it counts as not built.

### 6.10 Reports (PDF / Excel)

- **PDF:** white page, ink text, Archivo.
  - A thin yellow rule under the header with the logo.
  - Table headers on a light `#F3F0E8` band.
  - Status words in their status colors.
  - No full-page color blocks, so it prints cleanly.
- **Excel:**
  - Header row in ink with white text.
  - Frozen header row, Rs number format `"Rs "#,##0`, and sensible column widths.

The approved preview of this theme (light and dark Home screen) was shown to the owner on 2026-12-17. Match it.

### 6.11 Layout and responsive rules (added in stage 2.5)

| Name | Width |
|---|---|
| Phone | < 768 px |
| Tablet | 768–1023 px |
| Laptop | 1024–1439 px |
| Wide | ≥ 1440 px |

**Page frame**
- Laptop: content sits next to the sidebar, with 40 px padding. Max width **1200 px** (1320 px on wide). **Never a narrow centered column.**
- From 1600 px, center the frame in the space right of the sidebar, so the leftover space is split evenly instead of all on the right (stage 2.5 review).
- Phone: 16 px padding.
- Detail and list pages use a **12-column grid** on laptop. Project detail is 8 + 4 columns (main + side), with a 24 px gap.

**Type scale steps up on laptop**
- page title 28
- section title 17
- body and values 15–16
- labels 13 (never 12 for form labels)
- helper text 13

**Forms**
- Label → 6 px → field → 6 px → helper/error. **20 px between fields**, and 32 px between field groups.
- Groups have a title.
- On laptop, short fields (dates, numbers, selects) sit two per row. Long text is full width.
- Footer actions stay pinned (Cancel ghost, Save primary).

**Overlays by size**
- See the table in §5 "New / edit forms".
- **Never a phone-width dialog on laptop.**
- The drawer slides in from the right with a scrim, and keeps the page visible behind it.

**Cards and lists**
- Blocks are cards: `--surface`, 1 px `--border`, 12 px radius, 20 px padding (24 on laptop), with the header row inside the card.
- Tables: row height 56. The first column holds avatar + name + business stacked. Hover state. Actions sit at the row end.

**Empty states**
- Inside a card: one muted line + one action (e.g. "No scripts yet · Add script"), at most 72 px tall.
- Page-level: icon + headline + line + action, vertically placed in the upper third.

**Review widths:** 390, 768, 1280, 1440 and 1920 px. A layout passes only if it looks intentional at all five. From stage 5.5, 360 px is also checked, for no sideways scroll or cut-off content.

---

## 7. Project structure

```
index.html
public/                  favicon, apple-touch-icon, pwa icons, robots.txt
src/
  main.tsx, App.tsx      router, QueryClient, ThemeProvider, auth gate
  routes/                home, clients, client-detail, project-detail, reminders, reports, settings, sign-in
  components/            ui primitives (themed), layout (tab bar / sidebar), forms
  lib/supabase.ts        client
  lib/database.types.ts  generated
  lib/queries/…          TanStack Query hooks per table
  lib/reminders.ts       pure: project_overview rows → reminder items (unit tested)
  lib/reports/…          stats (unit tested), pdf builder, xlsx builder
  lib/format.ts          Rs formatting, phone normalization (unit tested)
  theme/                 tokens, light/dark
supabase/migrations/     schema, RLS, storage policies, view, indexes
vercel.json              SPA rewrite + security headers
assets/brand/            logo source files
docs/PLAN.md             this file
.env.example             VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (no real values)
```

---

## 8. Hosting, deployment and limits

**Vercel (free Hobby plan), deployed without git:**
- First time: run `npx vercel login`, then `npx vercel link` in the project folder. Once linked, the folder's `.vercel/` directory stays local.
- Preview deploy: `npx vercel`. Production: `npx vercel --prod`. Both build on Vercel from the uploaded folder.
- `vercel.json` holds:
  - the SPA rewrite (all paths → `/index.html`)
  - the security headers from section 3
- Env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set in the Vercel project settings (Production + Preview).
- `.env`, `.env.local` and `.vercel/` are excluded from the upload (`.vercelignore`).
- Address: the free `*.vercel.app` subdomain. `app.bkodyssey.com` can be added later on the free plan.
- Rollback: Vercel keeps every deployment, so a previous one can be promoted from its dashboard.

**No git:**
- The builder works directly in `D:\Client-Management-IOS`. No `git init`, no GitHub, no commits until the owner asks.
- Until then, Vercel's deployment history is the only version history. **The builder confirms with the architect before large rewrites or deletions.**

**Supabase free plan limits** (fine for this app; checked at each stage review):
- 500 MB database and 1 GB file storage. Script uploads are capped at 25 MB each.
- **The project pauses after about 7 days without activity.** Normal use keeps it awake. If it pauses, it's resumed from the Supabase dashboard, and no data is lost.
- **No automatic backups**, which is why "Export everything" exists. The owner runs it themselves; nothing in the app reminds them.
  - Script files are not inside the Excel backup.
  - The export lists them, and they stay in Supabase Storage.

## 9. Build stages (architect review after each)

1. **Foundation.** Vite + React + TS scaffold, Tailwind tokens (light/dark), **full custom component set + `/dev/ui` page (section 6.9)**, Supabase migrations with RLS and storage policies, sign-in, responsive shell (tab bar / sidebar), `vercel.json`, first Vercel preview deploy via CLI. *Review: the RLS gate in section 3, a check that no service key is in the bundle, and `/dev/ui` against section 6.9.*
2. **Clients & projects.** CRUD, packages in Settings, project detail sections, scripts with file upload, payments, revisions, search.
2.5. **UI revamp + per-ad pricing (added after owner feedback, 2026-12-17).** Layout system (§6.11), project detail redesign, form overlays by size, `project_ads` with the same-for-all switch, duration in seconds. *Review at 390/768/1280/1440/1920, light and dark.*
3. **Reminders + Home.** (paused until 2.5 is approved) Reminder rules with tests, Reminders page, Home summary and stats.
4. **Reports.** Stats with tests, PDF and Excel exports, share/download, full backup export.
5. **Polish.**
   - PWA manifest and icons, then add to the home screen on both iPhones and verify.
   - Empty, loading and error states.
   - Dark-mode pass.
   - Laptop layout pass.
   - Production deploy (`vercel --prod`).
5.5. **Android (added 2026-12-17, after stage 5 was sent).** Back button closes overlays, keyboard-safe sheets, 360 px width, per-file share check (Chrome can't share Excel files), an "Install app" row in Settings, Android install steps.
6. **Invoices (added 2026-12-17).** Invoice generator matching the owner's reference PDF, plus the logo; tables, number function, settings defaults, editor, list, project card.

---

## 10. Open items (need the owner's answer)

1. **Vercel Hobby terms.** Vercel's free plan is meant for personal, non-commercial use, and this is a business tool.
   - This is fine while building.
   - For long-term use, either accept that, move to Vercel Pro ($20/month), or deploy the same build to **Cloudflare Pages** or **Netlify**, whose free plans allow commercial use.
   - The code doesn't change either way, only the hosting config.
