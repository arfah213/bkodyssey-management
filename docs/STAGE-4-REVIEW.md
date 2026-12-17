# Stage 4 review (architect)

Reviewed 2026-12-17 against `docs/PLAN.md` (§5 Reports, Metrics, Settings; §6.10) and `docs/BUILDER-STAGE-4.md`.

## Verdict: **Approved. Stage 5 can start.**

Reports, the PDF and Excel files, and Export everything all match the plan. The totals agree, and the export libraries never load until you export. The CSP is unchanged.

## What I checked myself

| Check | Result |
|---|---|
| `npm test` | 218/218 (re-run) |
| `npm run build` | Passes. Main chunk 8.2 kB gzip (+1.1 kB). The PDF (140 kB) and Excel (257 kB) libraries are separate chunks, loaded only through `import()` on export. The only size warning is for the lazy Excel chunk, which is fine. |
| `scripts/contrast.mjs` | 0 fails |
| Native controls grep, Supabase calls in components | Clean |
| `vercel.json` CSP | Unchanged: no `unsafe-eval`, no new origins |

**Code**
- **Paging:** `everything()` asks for 1,000 rows at a time until a short page comes back. It's used for every report list and every backup table, and the order (by id) keeps pages stable.
- **Summary:** comes only from `period_summary`.
- **Backup date:** set only after the file is built, and not for a cancelled export. If saving the date fails, the file is kept and the owner is told.

**Sample files** (`docs/samples/`, invented data)
- **PDF:**
  - logo, name, range and created time, with the yellow rule
  - the summary grid
  - three tables with colored status words and total rows
  - a footer with "Page 1 of 1"
  - totals agree: payments = Collected (Rs 35,000), outstanding = Outstanding (Rs 97,500)
- **Report Excel:**
  - four sheets, each with a frozen header and filters
  - money as real numbers in `"Rs "#,##0`, and dates as real dates
- **Backup Excel:**
  - Read me, one sheet per table with every column and id, and the Files sheet
  - times in UTC, and the file says so

**Screens:** Reports at 1920 (file ready) and 390 (dark), and phone reminder rows. The layout follows §6.11; the phone rows are now about 100 px with tap targets kept.

## Decisions

| Item | Decision |
|---|---|
| **Backup banner removed at the owner's request** | **Accepted; it's the owner's call.** PLAN §1, §5 and §8 are updated so no later stage brings it back. Backups now depend on the owner remembering Settings → Export everything. |
| `npm audit`: 8 findings through `exceljs` 4.4.0 | **Accepted.** The flagged packages (`unzipper`, `archiver`, `rimraf`, `glob`) don't appear in the shipped Excel chunk (searched: 0 matches). They serve ExcelJS's Node-only file reading. Re-run the audit at stage 5, and switch only if a finding reaches the browser build. |
| Zod setup moved out of `main.tsx` | Accepted |
| Export libraries and fonts not precached | Accepted (an export needs a connection anyway) |
| jsPDF's optional chunks built but never loaded | Accepted |
| Range control two by two on phone; Custom starts from the current range | Accepted |
| Excel total rows below the filter area | Accepted |

## Carry into stage 5
1. **Avatar initials:** use letters only, so "Ayesha Khan (demo)" gives "AK", not "A(". This also covers real names with symbols.
2. **Large amounts on phone Home** must not wrap. Scale the number down, for example with `clamp()`.
3. **Long file names on the Reports page** break mid-extension ("…31.\npdf"). Let the name break at `_` or `-`, or truncate it in the middle.
4. **Update `docs/DEMO-DATA.md`** for the shoot rule (shoots are never overdue) and its reminder counts. Only if the demo files still exist; they're not in the project folder now.
5. **Re-run `npm audit --omit=dev`** and report.

## Owner steps (real project)
1. **Laptop:**
   - Reports → This month, then create and download the PDF and the Excel file
   - open both, and print the PDF once
2. **iPhone:** Reports → Create report → Share → Save to Files or WhatsApp.
3. **Settings → Export everything:**
   - compare the row counts on "Read me" with the app
   - check the "size in bytes" column on "Files"
