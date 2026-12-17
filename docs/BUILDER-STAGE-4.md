> **Changed after the build (2026-12-17):** the owner had the Home backup banner removed. Every banner item below is struck through and **must not be built again**. PLAN.md §1, §5 and §8 have been updated to match. Export everything in Settings stays.

You are the builder for **Bkodyssey**. Stages 1–3 are approved, and the stage 3 SQL is live on the owner's project. This prompt covers **stage 4: Reports and Export everything** (~~and the backup nudge~~, removed). The architect reviews at five widths when you finish.

## Read first
1. `docs/PLAN.md`, updated for this stage:
   - **§5:** "Reports" (range, the two-step create/share, contents, "Totals must agree"), "Metrics", "Settings" (Export everything) ~~and Home (backup nudge)~~ (removed)
   - **§6.10:** report design
   - **§8:** Supabase limits
2. `docs/STAGE-3-REVIEW.md`, section B: the fixes you do first.

If anything here conflicts with PLAN.md, stop and ask.

## Hard rules (unchanged)
1. **No git.**
2. **Only stage 4.** No PWA icons, deploy or polish pass; those are stage 5.
3. **Never** use the service-role key.
4. **Ask before deleting** anything you didn't create in this stage.
5. **Don't edit `docs/PLAN.md`.**
6. **Studio Paper (§6) and the layout rules (§6.11) apply.**
7. **Never skip custom UI.** New components go on `/dev/ui` first, in all states and both themes.
8. **No Supabase calls in components.**
9. **Don't loosen the CSP in `vercel.json`.**
   - No `unsafe-eval`, and no new outside origins.
   - If a library needs either, stop and report instead of working around it.
   - Fonts and the logo are bundled with the app, never fetched from a CDN.
10. **No database changes are expected.** If you find you need one, stop and ask first.

---

## Part 1: Fixes from the stage 3 review (do first)

1. **Shoots are never overdue.**
   - Shoots show only while `shoot_on ≥ today` (PLAN §5, changed).
   - Update `reminders.ts` and its tests. A shoot from yesterday produces nothing.
2. **Bigger Today-card counts:** about 40–48 px on laptop and 32 px on phone, in Archivo expanded. Check that the card still fits at 390 px.
3. **Shorter reminder rows on phone:**
   - Move the relative date onto the label line.
   - Keep the icon buttons and "Mark done" on one row.
   - Aim for about 100 px per row, keeping 44 px tap targets.

---

## Part 2: Report data (`src/lib/reports/`, pure and unit-tested)

1. **Ranges (`ranges.ts`)**
   - This week runs Monday to Sunday. This month and Last month are calendar months.
   - Custom uses two date pickers: the end can't be before the start, and the range is at most 366 days.
   - Every range is built from the device's local `today`.
   - **Tests:**
     - a week that spans two months, and one that spans a new year
     - Last month when today is in January
     - 29 February
     - the 366-day limit
2. **Data (`queries/reports.ts`)**
   - **Summary:** call `period_summary`. **Never recompute a metric in the app.**
   - **Projects:** from `project_overview`, the projects with `inquiry_on`, `deal_locked_on` or `delivered_on` in range.
   - **Payments:** with `paid_on` in range, including the client and project names.
   - **Outstanding:** all `is_billable` projects with balance > 0.
   - **Page every list in steps of 1,000** (`range()`), until a short page comes back. Supabase quietly stops at 1,000 rows otherwise.
3. **Report model (`build-report.ts`)**
   - Turns that data into one plain object, which both the PDF and the Excel builders use.
   - Sort orders:

     | Table | Sorted by |
     |---|---|
     | Projects | the latest of their in-range dates, newest first |
     | Payments | `paid_on` |
     | Outstanding | balance, largest first |

   - **Tests (PLAN §5 "Totals must agree"):**
     - the Payments total equals Collected
     - the Outstanding total equals Outstanding
     - each Projects row is included for the right reason

## Part 3: PDF (`pdf.ts`)

**Library:** jsPDF with jspdf-autotable. **Load it only when the owner taps "Create report"** (a dynamic `import()`), never in the main bundle.

**Page**
- A4 portrait, 15 mm margins.
- **Font:** Archivo. jsPDF needs static TTF files, so bundle Regular and SemiBold from the official Archivo release (OFL). Include its license file.
- **Header on page 1:**
  - the logo, from `assets/brand`, as an embedded PNG
  - the business name from settings
  - "Report · 1 Dec 2026 – 31 Dec 2026" and "Created 17 Dec 2026, 4:05 pm"
  - a thin yellow rule underneath
- **Footer on every page:** the report footer text from settings, and "Page 2 of 5".

**Content**
- **Summary:** a grid of label and value pairs. Conversion is shown as %, or "–" when empty.
- **The three tables:**
  - header band `#F3F0E8`, and the header repeats on each page
  - money right-aligned as "Rs 12,500", with a bold total row
  - stage and payment status words in their status colors
  - long client or project names wrap; they're never cut off
- **Empty tables:** "No payments in this range.", not an empty grid.
- **No full-page color blocks** (§6.10).

## Part 4: Excel (`xlsx.ts`)

**Library:** ExcelJS, loaded only when it's needed, like the PDF library.

**Sheets:** Summary, Projects, Payments, Outstanding (§5).

**Every sheet**
- Header row in ink with white text, frozen, with filters.
- Sensible column widths.

**Cells**
- Money is stored as **real numbers**, formatted `"Rs "#,##0`.
- Dates are **real dates**, formatted `d mmm yyyy`.
- Conversion is a real percentage.
- **All text is written as plain text values, never as formulas.** A client named `=1+1` must stay text. Test this.

**Summary sheet:** the header details and the metrics. The tables' totals are worked out in code and written as values, not as Excel formulas.

## Part 5: Reports page (`/reports`)

**Header:** the title, then a range control: a segmented control for This week, This month, Last month and Custom. Custom opens two of the app's own date pickers.

**Preview**
- The summary tiles, plus "12 projects · 30 payments · 8 outstanding".
- Laptop: the 12-column grid. Phone: stacked.

**Exporting**
- A format choice: **PDF** or **Excel**.
- Then the primary button, **"Create report"**.
- **Two steps** (PLAN §5). iPhone Safari only allows sharing straight after a tap, and building the file takes too long for that. So:
  1. "Create report" builds the file. Show progress, and a Cancel button if it takes longer than 1 second.
  2. Then show **"Share"** (only if `navigator.canShare({ files })` is true) and **"Download"**, plus the file name and size.
- **Download:** a blob link that's revoked afterwards.
- **Changing the range or format clears the created file.**

**Errors:** inline, with Retry, in plain words ("Couldn't create the report. Check your connection and try again.").

## Part 6: Export everything (~~and the backup nudge~~, removed)

1. **Export everything** is in Settings, with "Last backup: 10 Dec 2026", or "Never".
   - **Sheets:**
     - one per table: clients, packages, projects, project_ads, scripts, payments, revisions, app_settings
     - **Files:** every `scripts` row with a file. The path, name, size and project. The files themselves stay in Storage.
     - **Read me:** the export time, the row count per sheet, and one line saying script files aren't included.
   - Every column is included, ids too. Same cell rules as Part 4.
   - Page every table (Part 2).
   - **Set `last_backup_at = now()` only after the file was created**, then show Share and Download the same two-step way.
   - File name: `Bkodyssey-Backup-2026-12-17.xlsx`.
2. **Removed by the owner. Do not build.**
   ~~2. **The backup nudge on Home** (PLAN §5), when `last_backup_at` is empty or more than 7 days old.~~
   ~~- A slim banner, not a modal: "Last backup 9 days ago" (or "No backup yet"), with **Back up now** and **Later**.~~
   ~~- "Later" hides it for 24 hours on that device (local storage).~~
   ~~- "Back up now" runs the same export as Settings.~~

## Part 7: Size

- The main `index` chunk may grow by **at most 3 kB gzip**.
- jsPDF, autotable, ExcelJS and the fonts load only on export. List their chunk sizes in the report.
- Check that a new visit to Home doesn't download any of them.

## Part 8: Tests and checks

**Unit tests**
- Part 1: the shoot rule
- Part 2: ranges, the report model, totals agreeing
- **PDF:** build a report from fixtures and parse the output. Check the page count, header text, footer page numbers, the totals and the empty-table text.
- **Excel:** read the file back with ExcelJS. Check:
  - sheet names
  - number and date formats
  - frozen headers
  - values
  - the `=1+1` name stays text
- **Paging:** 2,500 fake rows come back complete.
- **Export everything:** every table is present, the row counts match, and `last_backup_at` is set only on success (also test a failure halfway).

**`verify.mjs`**, at 390, 768, 1280, 1440 and 1920 px, light and dark:
- each range option
- the custom range limits
- create PDF and Excel, and capture the download
- the file name is correct
- Share is hidden where it isn't supported
- ~~the backup banner: shows, "Later" hides it, "Back up now" updates "Last backup"~~ (removed)
- Settings: "Back up" updates "Last backup"
- **On Home, no export library is requested** (check the network)

**Layout assertions from earlier stages still pass. The grep check, as before.**

## Owner steps (put in the report)
1. Open Reports and create this month's PDF and Excel on the laptop. Open them in a PDF viewer and Excel, and print the PDF once.
2. On an iPhone: create a report, then use Share → Save to Files or WhatsApp.
3. Settings → Export everything. Open the file and check the row counts against the app.
4. ~~Check that the Home banner went away.~~ (no longer applies: the banner was removed)

## Stop and report
Write `docs/STAGE-4-REPORT.md` with:
1. The Part 1 fixes, with proof.
2. Files and dependencies added (with versions and licenses).
3. Deviations, and why.
4. Owner steps, copy-paste ready.
5. Results:
   - build, with all chunk sizes and the main chunk growth
   - `npm test`, `verify.mjs`, the contrast script and the grep check
   - `npm audit --omit=dev`
6. Screenshots in `docs/screenshots/stage-4/` at all five widths, light and dark:
   - the Reports page with the preview, the custom range open, a file ready, and an error
   - ~~the backup banner on Home~~ (removed)
   - Settings showing the backup
   - the Today card and a reminder row on phone (fixes 2 and 3)
7. **Sample files** in `docs/samples/`: a PDF and an Excel report, plus a backup file, all made from **fixture data, not real client data**.
8. Open questions.
