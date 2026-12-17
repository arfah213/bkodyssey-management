You are the builder for **Bkodyssey**. This prompt covers **stage 6: the invoice generator**. Start it after stages 5 and 5.5 are reported. The architect reviews at five widths (plus 360 px), and compares the invoice PDF with the owner's reference.

## Read first
1. **`docs/reference/invoice-reference.pdf`**: the owner's own invoice. **The PDF you make must look exactly like it:** same fonts, colors, sizes, positions and structure. **There's one addition: the logo before "BK ODYSSEY"** (Part 4).
   - The reference contains the owner's real payment details. **Never copy those values into code, tests, fixtures, samples or screenshots.** Use made-up ones ("Easypaisa", "Test Account", "03000000000").
2. `docs/PLAN.md`:
   - **§4 "Invoices (stage 6)":** tables, number, rules, settings
   - **§5 "Invoices (stage 6)":** screens
   - **§9:** stage 6
3. The hard rules from `docs/BUILDER-STAGE-5.md` and `5.5` still apply.

If anything here conflicts with PLAN.md, stop and ask.

## Hard rules
1. **No git.**
2. **Never** use the service-role key.
3. **Ask before deleting** anything you didn't create.
4. **Don't edit `docs/PLAN.md`.**
5. **The app's own screens use Studio Paper (§6) and §6.11.** Only the **invoice PDF** uses the reference's blue-grey style.
6. **Never skip custom UI.** New components go on `/dev/ui`.
7. **No Supabase calls in components.**
8. **Don't loosen the CSP.**
9. **Don't rebuild the backup banner.**
10. **Database changes only in a new migration**, plus `supabase/upgrade-stage-6.sql` (one transaction). Regenerate `setup.sql`.
11. **Production deploy only after the owner says "deploy".**

---

## Part 1: Database (migration `…000008_invoices.sql`)

Follow PLAN §4 "Invoices (stage 6)" exactly.

1. **`invoices` and `invoice_items` tables**
   - `owner_id default auth.uid()`
   - RLS policies for `authenticated` using `(select auth.uid())`; `anon` revoked
   - composite foreign keys `(id, owner_id)`, with `invoice_items` cascading from `invoices`
   - **`client_id` and `project_id` are `on delete set null`**, so invoices outlive deleted clients and projects
   - checks: `qty > 0`, `rate >= 0`, `discount >= 0`, `status in ('issued','void')`, and `number` unique per owner
   - `amount` is a generated column (`qty * rate`)
   - `updated_at` triggers, and indexes on `client_id`, `project_id` and `issued_on`
2. **No delete policy on `invoices`.** Invoices are voided, never deleted, so a number is never reused. Items are replaced only through the functions below.
3. **`invoice_overview` view** (`security_invoker`, `authenticated` only): each invoice plus `subtotal`, `total` (subtotal − discount) and `item_count`.
4. **Add the invoice defaults to `app_settings`** (PLAN §4).
   - `invoice_includes` defaults to the reference's four bullets.
   - `invoice_responsibility` defaults to the reference's "Client's responsibility" sentence. Copy it exactly from the reference.
   - **The three payment fields default to empty.** The owner fills them in Settings.
5. **`create_invoice(p jsonb)`**: `security invoker`, `set search_path = ''`, `authenticated` only.
   - **If `project_id` is given:** the project must exist and be `is_billable`. Otherwise raise "Invoices can be made once the deal is accepted." If `client_id` is given, it must be that project's client.
   - **Validate:** at least one item; qty > 0; rate ≥ 0; discount ≥ 0 and not more than the subtotal; `bill_to` not empty.
   - **Make the number:** `BKO-` + `to_char(issued_on, 'DDMMYY')` + `-` + 4 random characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, using `gen_random_uuid()` or `extensions.gen_random_bytes` as the random source. **Retry up to 5 times if the number clashes.**
   - Insert the invoice and its items in one transaction, and return the `invoice_overview` row.
6. **`update_invoice(p_id uuid, p jsonb)`**
   - Same checks.
   - **The number never changes**, even if the date is edited.
   - Replaces the items all at once.
   - Refused on a void invoice.
7. **`void_invoice(p_id uuid)`** sets `status = 'void'`.
8. **Tests:**
   - the number format and its uniqueness: force a clash and check the retry
   - the project-stage rule, for every stage (`refused` and `cancelled` are refused)
   - validation failures change nothing
   - update keeps the number; void
   - a second user sees and changes nothing
   - `anon` is denied everywhere
   - deleting a client keeps its invoices with `client_id` null
   - the view's totals

## Part 2: Filling an invoice from a project (`src/lib/invoices/from-project.ts`, pure, unit-tested)

| Field | Comes from |
|---|---|
| `bill_to` | the client's business name if set, otherwise the client's name |
| `issued_on` | today |
| Items, **uniform project** | **one row:** description = the package name if linked (otherwise "Professional Video Production Package"); details = "Complete production of {n} videos"; qty = `ad_count`; rate = `ad_unit_price`, or `total_price ÷ ad_count` when there's no unit price. **Check that qty × rate = `total_price`.** If rounding breaks that, use qty 1 and rate = `total_price`, with details "{n} videos". |
| Items, **itemized project** | **one row per ad:** description = ad title; details = "{type} · {duration}"; qty 1; rate = the ad's price |
| `discount` | the project's discount |
| `includes`, `responsibility`, payment fields, `brand_name`, `tagline`, `footer` | the Settings defaults |

**Every field stays editable.** If the edited total differs from the project's net price, show a quiet note, "Project total is Rs 92,000". It's allowed, for example for a part invoice.

**Tests:** uniform with a unit price, uniform without one, a rounding case, itemized, with a discount, without a package, and the business-name fallback.

## Part 3: Screens

1. **`/invoices` list**
   - search by number, bill-to or client
   - chips: Issued, Void, All
   - rows show number, bill to, project, date and total, with a "Void" pill where it applies
   - laptop: 56 px table rows; phone: cards
   - empty state: "No invoices yet" with **New invoice**
2. **Navigation**
   - **Laptop and tablet:** an "Invoices" sidebar item, after Reminders.
   - **Phone:** the Reports tab page gets a segmented control, **Reports · Invoices**. Both `/reports` and `/invoices` highlight the Reports tab.
   - "New invoice" goes in the New menu.
3. **`/invoices/new` and `/invoices/:id/edit`**: a full page, like New project.
   - **Start choice:** **From a project** or **Blank**.
     - *From a project:* a client picker, then a project picker.
     - **Projects before "accepted" are listed but disabled**, with "Available once the deal is accepted".
     - Choosing a project fills the form (Part 2).
     - Opening from a project page starts with that project chosen.
   - **Sections:**

     | Section | Fields |
     |---|---|
     | Bill to and date | bill to, date (the app's own date picker) |
     | Items | each row has description, details, qty, rate and a computed amount; rows can be added, removed and dragged to reorder |
     | Discount | one amount |
     | Package includes | a list editor for the bullets: add, remove, reorder |
     | Client's responsibility | text |
     | Payment details | method, account name, account number |
     | Footer | text |

   - **Laptop:** the form on the left (7 columns), and a **live preview on the right (5 columns, sticky)**. The preview is an HTML/CSS replica built from the **same layout constants** as the PDF, scaled to fit. Don't use an iframe or a blob PDF; that would need CSP changes.
   - **Phone:** the form, then a **Preview** button that opens a full-screen sheet.
   - **Saving:** **Create invoice** calls `create_invoice`. The page then shows the number, plus the same two-step **Create PDF → Share / Download** used by Reports, with the per-file share check from 5.5.
   - Unsaved changes are protected (5.5).
4. **Invoice detail** (`/invoices/:id`)
   - the preview, the number, status and linked project
   - actions: **PDF**, **Edit**, **Void** (the app's confirm dialog: "Void invoice BKO-…? It stays in the list, marked void.")
   - **A void invoice's PDF gets a light "VOID" watermark.** That's the only change from the reference style.
5. **Project page:** an **Invoices** card listing the project's invoices, with **Create invoice**. Before "accepted", the button is disabled, with the reason shown as text (not a hover-only tooltip).
6. **Add payment:** if the project has invoices, offer the newest invoice number as a chip that fills the reference field.
7. **Settings → Invoice defaults:** brand name, tagline, includes (the list editor), responsibility, the payment fields and footer. **Changes affect new invoices only.**
8. **Backup:** Export everything gets `invoices` and `invoice_items` sheets. The stage 4 test that checks every table and column must cover them.
9. **Demo data:** if `supabase/demo/delete-demo.sql` exists, it must also delete invoices whose `client_id` is a demo client **before** deleting the clients. Otherwise they'd survive with `client_id` null. Update `docs/DEMO-DATA.md` to match.

## Part 4: The invoice PDF (`src/lib/invoices/pdf.ts`)

jsPDF, loaded on demand like the reports. Units are **pt**, on A4 (595.28 × 841.89) with a top-left origin. **y values are text baselines measured from the top. Fonts are jsPDF's built-in Helvetica and Helvetica-Bold** (as in the reference), so there's no font file to load.

**Colors**

| Name | Hex | Used for |
|---|---|---|
| ink | `#17243A` | main text, the name, the total |
| blue | `#315B8A` | "INVOICE" |
| muted | `#5B6573` | labels, tagline, details, footer |
| line | `#D8E0E8` | borders and rules |
| fill | `#EEF3F8` | header bands and the total box |

**Page frame:** left edge x = 51.02, content width 493.23, right edge 544.25.

| Element | Font | Size | Color | Position |
|---|---|---|---|---|
| **Logo (new)** | – | 36 × 36 | – | x 51.02, top 57. Use the bundled report logo PNG, at least 300 px. |
| "BK ODYSSEY" (`brand_name`) | Bold | 22 | ink | baseline 76.4, **x 97** (moved right of the logo; the reference had x 51) |
| Tagline | Regular | 9 | muted | baseline 91.4, **x 97** |
| "INVOICE" | Bold | 20 | blue | baseline 74.4, right-aligned to 544.25 |
| Top rule | – | 1 pt | line | y 119.7, x 57.02 → 538.25 |
| **Meta table** | | | | top 140.4, height 54, x 51.02, width 493.23. Header band 26 high in fill. Column lines at +164.41 and +311.81. Outer border 0.6, inner lines 0.4, in line color. |
| ↳ "INVOICE NUMBER", "DATE", "BILL TO" | Bold | 8 | muted | baseline 155.0; x 59, 223.4, 370.8 |
| ↳ number, date ("16 December 2026"), bill to | Regular | 9.5 | ink | baseline 182.5; same x values |
| "SERVICE DETAILS" | Bold | 8 | muted | baseline 224.7, x 57 |
| **Service table** | | | | top 238.1, x 51.02, width 493.23. Header band 34 high in fill. Column lines at +249.45, +300.47 and +391.18. Borders as above. |
| ↳ Description / Qty / Rate / Amount | Bold | 9.5 | ink | baseline 256.7; x 59, 308.5, 359.5, 450.2 |
| ↳ item row | | | | 48 high when it has details, 34 without. Description in Regular 9.5 ink (baseline row top + 18.6); details in Regular 8 muted (+14). Qty and rate in Regular 9.5 ink, and **amount in Bold 9.5 ink**, centered vertically (row top + 25.6 for a 48 row). |
| ↳ discount row (only when > 0) | Regular | 9.5 | ink | 34 high. Description "Discount"; Amount "− PKR 2,000" in Bold. |
| "PACKAGE INCLUDES" | Bold | 8 | muted | baseline 347.1, x 57 (the reference positions; everything below moves down with extra item rows) |
| Bullets | Regular | 9.5 | ink | "• " + text; first baseline 366.2, then +14 each; x 57 |
| Responsibility | Bold 8.5 ink for "Client's responsibility: ", then Regular 8.5 muted | | | first baseline 429.7, leading 12, wrapped at width 481 from x 57 |
| **Total box** | | | | top 470.4, height 32, x 51.02, width 493.23, fill with a 0.7 line border |
| ↳ "TOTAL AMOUNT" | Bold | 8 | muted | baseline 485.9, x 61 |
| ↳ total ("PKR 50,000") | Bold | 14 | ink | baseline 491.9, right-aligned to 534.25 |
| "PAYMENT DETAILS" | Bold | 8 | muted | baseline 530.6, x 57 |
| Payment labels | Bold | 8.5 | muted | x 53; baselines 555.8, 579.8, 603.8 |
| Payment values | Regular | 9.5 | ink | x 172.1; baselines 554.8, 578.8, 602.8 |
| Payment row rules | – | 0.4 | line | under rows 1 and 2 only (y 566.8, 590.8), x 51.02 → 544.25 |
| Footer rule | – | 0.8 | line | y 651, x 57.02 → 538.25 |
| Footer text | Regular | 8.5 | muted | centered on x 297.64, baseline 668.9 |

**Formatting**
- **Money is "PKR 50,000"**, not "Rs": grouped, no decimals unless the amount has paise.
- The date is spelled out: "16 December 2026".

**Flow**
- Everything after the service table moves down by the extra height of any added item rows, the discount row, extra bullets or extra responsibility lines.
- **The total box, payment details and footer never split across pages.** If they don't fit, they move to page 2 together.
- **Only when there's more than one page**, add "Page 1 of 2" (Regular 8, muted, bottom right, baseline 820). The reference has one page and no page number.
- Leave out the payment rows whose values are empty, and leave out the whole "PAYMENT DETAILS" block if all three are empty.

**File name:** `BK_Odyssey_Invoice_<total qty>_Videos_<total without commas>_<YYYYMMDD of issued_on>.pdf`, as in the reference.

## Part 5: Proving it matches the reference

1. **Position test (required)**
   - Build an invoice with the reference's own values, except fake payment values and the added logo. That means: `BKO-161226-01` as a fixed number for the test only, 16 December 2026, "Client", the one item, the 4 bullets, the responsibility text, and PKR 50,000.
   - Extract the text items from your PDF and from the reference with `pdfjs-dist`.
   - **Every text item except the shifted name and tagline must match the reference: font, size and color exactly, and x/y within ±1 pt.** The name and tagline must sit at x 97.
   - Compare the rectangles and rules the same way.
2. **Visual comparison**
   - Render both PDFs to PNG at 2×: pdfjs in a Playwright page, with a canvas.
   - Save `docs/samples/invoice-compare.png`: reference left, yours right, and a difference image. The only differences should be the logo, the name and tagline shift, and the payment values.
3. **Samples** in `docs/samples/`, with fake payment details:
   - `invoice-reference-match.pdf`
   - a 6-ad itemized invoice with a discount
   - a long invoice that goes to 2 pages
   - a void invoice

## Part 6: Tests and checks
- **Unit tests:** Part 2, PKR formatting, the file name, layout flow (extra rows, page break rules, hiding empty payment rows).
- **Database tests:** Part 1.
- **`verify.mjs`** at 360, 390, 768, 1280, 1440 and 1920 px, light and dark:
  - creating from a project and blank
  - disabled projects before "accepted"
  - editing keeps the number; voiding
  - the PDF download and its file name
  - the phone preview sheet
  - the project card; the Add payment chip
  - the Settings defaults
  - the backup includes the invoice sheets
  - Back closes overlays (5.5)
- **Everything from earlier stages still passes.** Also the contrast script, the grep check and `npm audit --omit=dev`.

## Owner steps (in the report)
1. Run `supabase/upgrade-stage-6.sql` in the SQL Editor.
2. Settings → Invoice defaults: enter your payment method, account name and account number.
3. Open an accepted project → Create invoice → Create PDF. Open it next to your original invoice and compare.
4. Make a blank invoice, then void it.
5. Tell the builder "deploy" when you're happy.

## Stop and report
Write `docs/STAGE-6-REPORT.md` with:
1. Files and the migration.
2. Deviations, and why.
3. Owner steps.
4. Results: build (the main chunk must not grow by more than 3 kB gzip), `npm test`, `verify.mjs`, the position test's results (every item and its difference), the contrast script, the grep check, `npm audit`.
5. Screenshots in `docs/screenshots/stage-6/`: the list, new from a project, new blank, the detail, the void state, the project card and the Settings defaults, at all six widths, light and dark.
6. Samples and `invoice-compare.png`.
7. Open questions.
