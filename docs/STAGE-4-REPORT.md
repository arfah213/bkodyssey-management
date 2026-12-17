# Stage 4 report: Reports and Export everything

Built to `docs/BUILDER-STAGE-4.md`. No git, no deploy, no database change, no change to `vercel.json`, `docs/PLAN.md` untouched. Stage 5 not started.

Everything below was checked against a mock Supabase (the real migrations in PGlite). **Nothing was run against the real project or a real iPhone.**

## Removed at the owner's request: the Home backup banner

After seeing it, **the owner asked for the backup banner ("No backup yet · Back up now · Later") to be removed**. When asked whether to drop only the banner or the whole backup feature, the owner chose **the banner only**.

- **Removed:** the Home banner, `BackupNudge`, the "Later" 24-hour setting, the 7-day rule, their `/dev/ui` examples, their tests and checks, and the `home-banner-*` screenshots.
- **Kept:** Settings → Backup → **Export everything**, with "Last backup".
- **This now differs from the plan:** `docs/PLAN.md` (Home, "Backup nudge") and Part 6.2 of `docs/BUILDER-STAGE-4.md` still describe the banner. I did not edit `PLAN.md`; the architect should update it so a later stage doesn't bring the banner back.
- Nothing now reminds the owner to back up.

## 1. Stage 3 review fixes

| Fix | Change | Proof |
|---|---|---|
| Shoots are never overdue | `lib/reminders.ts`: a shoot shows only while `shoot_on ≥ today` | Unit test "shows from today on, and is never overdue"; browser check "yesterday's shoot is gone" at all widths |
| Bigger Today counts | New `text-hero` style: 32 px on phone, 44 px from 1024 px, Archivo expanded | Checks "Today counts are 32px on phone" and "40 to 48px on laptop"; no sideways scroll at 390 |
| Shorter phone reminder rows | Relative date moved to the label line; actions on one row | Checks "reminder rows are about 100px" (≤ 104) and "row actions keep their tap size" (≥ 44) |

Screenshots: `today-card-390-*`, `reminder-rows-390-*`.

## 2. Files and dependencies

**Dependencies**

| Package | Version | License | Use |
|---|---|---|---|
| jspdf | 4.2.1 | MIT | PDF, loaded on "Create report" only |
| jspdf-autotable | 5.0.9 | MIT | PDF tables |
| exceljs | 4.4.0 | MIT | Excel, loaded on export only |
| pdfjs-dist (dev) | 4.10.38 | Apache-2.0 | Reads the PDF back in tests |

**Fonts** (`src/assets/fonts/`), downloaded from the official `Omnibus-Type/Archivo` repository on GitHub (the `master` branch, not a tagged release):
`Archivo-Regular.ttf` (184 KB), `Archivo-SemiBold.ttf` (187 KB), `OFL.txt` (SIL Open Font License 1.1).

**New files**
- `src/lib/reports/`: `ranges`, `build-report`, `words`, `pdf`, `xlsx`, `backup`, `backup-due`, `run-backup`, `create`, `fixtures`, `reports.test`
- `src/lib/`: `paging`, `zod`, `useFileExport`, `useBackup`, `queries/reports`
- `src/components/ui/export-panel.tsx` (`ExportPanel`; on `/dev/ui` under "Stage 4")
- `src/components/reports/backup-card.tsx`
- `src/assets/report-logo.png` (made from `public/favicon.svg`, the vector redraw of the mark in `assets/brand`; `scripts/icons.mjs` regenerates it)
- `scripts/verify-stage4.mjs`, `scripts/samples.mjs`

**Changed:** Reports, Settings and `/dev/ui` pages; reminders logic, row and Today card; `pills.tsx` (status words now shared with the files); `vite.config.ts`; `main.tsx`; the schemas and sign-in imports; the mock and verify scripts; `tests/database.test.ts` (checks the backup lists every column of every table).

## 3. Deviations and choices to check

1. **Zod setup moved** from `main.tsx` to `lib/zod.ts`. Without this, the main chunk grew about 5 kB gzip (limit 3). The `zod` chunk went from 119.91 to 130.07 kB.
2. **Export libraries and report fonts are not precached** by the service worker, so a first visit never downloads them. An export needs a connection, which it needs anyway to read the data.
3. **jsPDF's optional parts** (`html2canvas`, `purify`, `index.es`) appear in the build but the app never loads them.
4. **Backup times are UTC** (the Read me sheet says so). Lists are joined with commas. Text over Excel's 32,767-character cell limit continues in extra columns.
5. **File sizes** on the Files sheet come from Storage. If Storage can't list a folder, the size is left blank and the backup is still made. Please check this column on the real project.
6. **Settings has a new "Backup" section** between Reports and Account.
7. **Range control is two by two on phone.** Custom starts from the range already on screen.
8. **Excel totals rows** sit below the filtered area, so sorting a column doesn't move them.

## 4. Owner steps

1. On the laptop: open **Reports** → **This month** → **PDF** → **Create report** → **Download**. Open the file and print it once. Then choose **Excel**, create, download and open it in Excel.
2. On the iPhone: open **Reports** → **Create report** → **Share** → **Save to Files** (or WhatsApp).
3. Open **Settings** → **Backup** → **Export everything** → **Download**. Open the file and compare the row counts on "Read me" with the app. Check the "size in bytes" column on "Files".

## 5. Results

| Check | Result |
|---|---|
| `npm run build` | passes |
| `npm test` | 218 / 218 |
| `node scripts/verify.mjs` | 1905 / 1905, five widths, light and dark; no console errors or CSP violations |
| `node scripts/contrast.mjs` | 0 fails |
| Grep for native controls and dialogs | only the hidden file input in `ui/file-upload.tsx` and one comment |
| Supabase calls in components or routes | none |
| `npm audit --omit=dev` | **8 findings (6 moderate, 2 high)** |

**About the audit.** All 8 come in through `exceljs` 4.4.0, the latest release: `unzipper` (high, unpacking a zip can write outside its folder), `uuid`, `glob`, `rimraf`, `archiver`. `unzipper` serves ExcelJS's Node file reader. The app loads the prebuilt browser file and only writes workbooks, so I don't believe any of these can be reached, but I have not proved it. `npm audit fix --force` would drop ExcelJS to 1.7.0, so I did not run it.

The tests, browser checks and build were all run again after the banner was removed.

### Chunk sizes

Main `index` chunk: **21.13 kB, gzip 8.20 kB** (was 17.70 / 7.06): **+1.14 kB gzip**, within the 3 kB limit.

| Loaded only on export | Size | gzip |
|---|---|---|
| `pdf` (jsPDF, autotable) | 432.12 kB | 139.92 kB |
| `xlsx` (ExcelJS) | 930.31 kB | 257.30 kB |
| Archivo Regular TTF | 183.54 kB | |
| Archivo SemiBold TTF | 186.70 kB | |
| report logo PNG | 3.19 kB | |

| Other chunks | Size | gzip |
|---|---|---|
| vendor-react | 310.93 kB | 98.04 kB |
| vendor-supabase | 203.08 kB | 51.90 kB |
| vendor-radix | 139.51 kB | 43.77 kB |
| zod | 130.07 kB | 39.60 kB |
| format (date-fns) | 41.19 kB | 10.00 kB |
| vendor-query | 36.45 kB | 10.62 kB |
| project-detail | 33.27 kB | 10.63 kB |
| useFileExport (export glue) | 9.99 kB | 4.32 kB |
| new-project | 10.20 kB | 4.18 kB |
| reminders | 9.44 kB | 3.67 kB |
| settings | 8.79 kB | 3.68 kB |
| home | 6.95 kB | 2.80 kB |
| reports | 6.13 kB | 2.59 kB |
| all other chunks | under 8 kB each | |

Never loaded (jsPDF optional parts): `html2canvas` 198.82 kB, `index.es` 151.28 kB, `purify` 30.45 kB.

## 6. Screenshots (`docs/screenshots/stage-4/`)

For each of 390, 768, 1280, 1440 and 1920, light and dark: `reports-preview`, `reports-custom`, `reports-custom-picker`, `reports-ready`, `reports-error`, `settings-backup`. On phone: `today-card`, `reminder-rows`. Plus `dev-ui-stage-4-<width>`.

This run saves only stage 4 screenshots; earlier stages' folders are unchanged.

## 7. Sample files (`docs/samples/`, invented data)

- `Bkodyssey-Report-2026-12-01_to_2026-12-31.pdf`
- `Bkodyssey-Report-2026-12-01_to_2026-12-31.xlsx`
- `Bkodyssey-Backup-2026-12-17.xlsx`

## 8. Open questions

1. Is the `exceljs` audit result acceptable, or should the architect choose another Excel library?
2. Left over from the demo-data task, not part of this stage: avatar initials show "A(" for names ending "(demo)", and large amounts on phone Home can wrap. Also, `docs/DEMO-DATA.md` still describes the old "shoot 1 day late" behaviour and its reminder counts.

## Appendix: full build output

```
dist/registerSW.js                                           0.13 kB
dist/manifest.webmanifest                                    0.43 kB
dist/index.html                                              2.66 kB │ gzip:   1.03 kB
dist/assets/report-logo-YNSYFEQP.png                         3.19 kB
dist/assets/archivo-vietnamese-wdth-normal-rJmnGBSt.woff2   34.46 kB
dist/assets/archivo-latin-ext-wdth-normal-7khWdh9v.woff2    86.24 kB
dist/assets/archivo-latin-wdth-normal-DY7AcnAa.woff2        90.10 kB
dist/assets/Archivo-Regular-CEjv-5P3.ttf                   183.54 kB
dist/assets/Archivo-SemiBold-6DA1dr67.ttf                  186.70 kB
dist/assets/index-Dwn73grD.css                              43.83 kB │ gzip:   9.26 kB
dist/assets/report-logo-DivvMjOs.js                          0.06 kB │ gzip:   0.08 kB
dist/assets/Archivo-Regular-BKohmdJT.js                      0.06 kB │ gzip:   0.08 kB
dist/assets/Archivo-SemiBold-ZWGrbCwn.js                     0.06 kB │ gzip:   0.08 kB
dist/assets/inline-empty-DdZzCZs5.js                         0.18 kB │ gzip:   0.17 kB
dist/assets/useDocumentTitle-DpoxObFS.js                     0.20 kB │ gzip:   0.18 kB
dist/assets/chevron-right-5BZ3HikH.js                        0.26 kB │ gzip:   0.19 kB
dist/assets/search-x-iAM1JFUc.js                             0.28 kB │ gzip:   0.21 kB
dist/assets/endOfWeek-D280xnML.js                            0.29 kB │ gzip:   0.21 kB
dist/assets/pencil-DTIGPaNa.js                               0.30 kB │ gzip:   0.24 kB
dist/assets/trash-oYId48Kg.js                                0.37 kB │ gzip:   0.24 kB
dist/assets/avatar-k3sutmXR.js                               0.38 kB │ gzip:   0.29 kB
dist/assets/grid-DASLbQxG.js                                 0.42 kB │ gzip:   0.23 kB
dist/assets/startOfMonth-0mVxHy5x.js                         0.50 kB │ gzip:   0.28 kB
dist/assets/not-found-CaR9phg1.js                            0.50 kB │ gzip:   0.32 kB
dist/assets/x-WGrQX6Mf.js                                    0.51 kB │ gzip:   0.42 kB
dist/assets/delete-dialog-Mn7-oHVK.js                        0.53 kB │ gzip:   0.37 kB
dist/assets/useToday-CRwe6osG.js                             0.63 kB │ gzip:   0.39 kB
dist/assets/filter-chips-CqWRi5yq.js                         0.67 kB │ gzip:   0.43 kB
dist/assets/words-BtZUJ0fa.js                                0.77 kB │ gzip:   0.39 kB
dist/assets/segmented-control-Dv8pdfri.js                    0.97 kB │ gzip:   0.56 kB
dist/assets/stat-tile-DHUPXJdO.js                            0.99 kB │ gzip:   0.52 kB
dist/assets/stepper-CpqS5KoP.js                              1.02 kB │ gzip:   0.63 kB
dist/assets/switch-Dww-b8OV.js                               1.02 kB │ gzip:   0.56 kB
dist/assets/card-B7W1PYyz.js                                 1.03 kB │ gzip:   0.57 kB
dist/assets/project-rules-bfLLrRxI.js                        1.05 kB │ gzip:   0.49 kB
dist/assets/multi-select-chips-fsY_kcDr.js                   1.15 kB │ gzip:   0.69 kB
dist/assets/rolldown-runtime-9C0vUP4u.js                     1.16 kB │ gzip:   0.64 kB
dist/assets/field-Clll5-Uy.js                                1.25 kB │ gzip:   0.72 kB
dist/assets/text-bits-DL9e1JDm.js                            1.43 kB │ gzip:   0.82 kB
dist/assets/packages-Ct8hyQM3.js                             1.57 kB │ gzip:   0.76 kB
dist/assets/sign-in-BKNiFr0d.js                              1.76 kB │ gzip:   0.89 kB
dist/assets/new-menu-DwTuFiof.js                             1.85 kB │ gzip:   1.01 kB
dist/assets/page-BlGPl9rg.js                                 1.93 kB │ gzip:   0.82 kB
dist/assets/contact-links-BNtkAfVy.js                        2.12 kB │ gzip:   1.05 kB
dist/assets/client-form-CYlOzl3o.js                          2.67 kB │ gzip:   1.20 kB
dist/assets/list-row-DtSKWEMm.js                             2.91 kB │ gzip:   1.26 kB
dist/assets/clients-Cn8WpRkP.js                              3.93 kB │ gzip:   1.68 kB
dist/assets/ads-editor-XH-InA7I.js                           4.43 kB │ gzip:   2.00 kB
dist/assets/date-picker-CUT8kHgK.js                          4.66 kB │ gzip:   2.13 kB
dist/assets/base-ZgJiadkN.js                                 4.96 kB │ gzip:   2.08 kB
dist/assets/button-D5oj9Gvm.js                               5.34 kB │ gzip:   2.44 kB
dist/assets/project-fields-BerxKvUF.js                       5.44 kB │ gzip:   2.22 kB
dist/assets/reminders-D03lQmEk.js                            5.68 kB │ gzip:   2.29 kB
dist/assets/clients-CLYAg08d.js                              5.70 kB │ gzip:   2.51 kB
dist/assets/client-detail-C_L_vzXW.js                        5.85 kB │ gzip:   2.62 kB
dist/assets/reports-CQhqwmBU.js                              6.13 kB │ gzip:   2.59 kB
dist/assets/projects-D2LsI5vP.js                             6.29 kB │ gzip:   2.47 kB
dist/assets/form-modal-DDTYLmjy.js                           6.31 kB │ gzip:   2.83 kB
dist/assets/dates-CwQIidm5.js                                6.38 kB │ gzip:   2.71 kB
dist/assets/home-DWRV4QyY.js                                 6.95 kB │ gzip:   2.80 kB
dist/assets/payments-NAImTuQR.js                             7.93 kB │ gzip:   3.18 kB
dist/assets/settings-ZU94GVoT.js                             8.79 kB │ gzip:   3.68 kB
dist/assets/reminders-TF5WvbW5.js                            9.44 kB │ gzip:   3.67 kB
dist/assets/useFileExport-pYXfdTzx.js                        9.99 kB │ gzip:   4.32 kB
dist/assets/new-project-BPqeL776.js                         10.20 kB │ gzip:   4.18 kB
dist/assets/index-Doo7iDy8.js                               21.13 kB │ gzip:   8.20 kB
dist/assets/purify.es-D0l3hBMH.js                           30.45 kB │ gzip:  12.11 kB
dist/assets/project-detail-pmniQ_tD.js                      33.27 kB │ gzip:  10.63 kB
dist/assets/vendor-query-BRl67R4U.js                        36.45 kB │ gzip:  10.62 kB
dist/assets/format-71VqL4it.js                              41.19 kB │ gzip:  10.00 kB
dist/assets/zod-C3GE6H3K.js                                130.07 kB │ gzip:  39.60 kB
dist/assets/vendor-radix-B29guD7b.js                       139.51 kB │ gzip:  43.77 kB
dist/assets/index.es-DsSUzgRO.js                           151.28 kB │ gzip:  48.80 kB
dist/assets/html2canvas-wHGU5k5N.js                        198.82 kB │ gzip:  46.37 kB
dist/assets/vendor-supabase-Dp26YL8v.js                    203.08 kB │ gzip:  51.90 kB
dist/assets/vendor-react-DZwob3Zz.js                       310.93 kB │ gzip:  98.04 kB
dist/assets/pdf-BP1kIWA_.js                                432.12 kB │ gzip: 139.92 kB
dist/assets/xlsx-ButYJG3I.js                               930.31 kB │ gzip: 257.30 kB
precache  73 entries (1120.54 KiB)
```
