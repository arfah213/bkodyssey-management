# Stage 5 report: polish, home-screen app, production readiness

**Not deployed: neither preview nor production.** This machine has no Vercel CLI login, so Part 5.5 (headers from a preview) is yours to do with step 2 below. Nothing was run against the real Supabase project or a real phone.

At the owner's request, stages 5, 5.5 and 6 were built first and then tested together, so the results below are for the final code, and the stage 5 screenshots include the later changes.

## 1. Stage 4 carry-overs

| Item | What was done | Proof |
|---|---|---|
| Initials use letters only | Bracketed notes and symbols are ignored; Urdu names give one letter | `lib/stage5.test.ts`: "Ayesha Khan (demo)" → AK, single word, symbols, Urdu |
| Large amounts don't wrap | Figures shrink to fit (`clamp()`), on Home, Reports and the project page | Check "large amounts stay on one line" with Rs 12,345,678 |
| Long file names | Break only after `_` or `-` | Unit test |
| `docs/DEMO-DATA.md` | Shoot rule and reminder count (41) updated | `scripts/demo-check.mjs` 27/27 |
| `npm audit` | See below | |

### `npm audit --omit=dev`: 8 findings (6 moderate, 2 high), all through `exceljs` 4.4.0

| Package | Severity | In a chunk the browser loads? |
|---|---|---|
| `unzipper` | high | No |
| `exceljs` | high (only through its dependencies) | It is the Excel chunk, loaded on export |
| `archiver`, `archiver-utils` | moderate | No |
| `zip-stream` | moderate | No (the name in the chunk is ExcelJS's own file) |
| `glob`, `rimraf` | moderate | No |
| `uuid` | moderate | **Yes.** The affected `v3`/`v5` code is bundled, but ExcelJS only calls `v4`, which the advisory does not cover |

## 2. What changed

- **Updates:** a new version waits and shows "A new version is ready. Reload". Nothing reloads by itself; pressing Reload with unsaved typing asks first. (`lib/pwa.ts`, `components/update-prompt.tsx`)
- **Offline:** the app opens and stays signed in even with an expired token; screens show an error with Retry; saving fails at once.
- **Database unreachable or paused:** the message from the brief, as a slim bar.
- **iPhone home-screen app:** safe areas, Share only for files, an explanation when sharing isn't possible, no rubber-band refresh.
- **States:** skeletons shaped like the screen, not-found pages with a way back, a crash page with Reload.
- **Keyboard:** focus returns to the button that opened a drawer or dialog (it didn't before).
- **Hosting:** `engines.node` `24.x`; `Permissions-Policy` and `X-Robots-Tag` added; no source maps; `.vercelignore` tightened.

## 3. Deviations and fixes to know about

1. **The update prompt is our own**, not the plugin's: the plugin's prompt mode reloads every open tab once one accepts, which could lose typing.
2. **Fixed a stage 4 bug:** the offline cache was leaving out the app's own font (Windows ignores letter case in the exclude rule), so offline screens used a fallback font.
3. **Fixed before it could reach you:** `.vercelignore` excluded `assets/`, which also matched `src/assets/`. The Vercel build would have failed.
4. **The inline theme script changed**, so its hash in the CSP changed. The policy is not looser.
5. `.vercelignore` also excludes `supabase/`, `tests/` and the test fixtures.
6. If the database is unreachable **and** the sign-in token has expired, errors can take about 30 seconds to appear.
7. The backup date is not recorded if the file cannot leave the device.
8. Call and WhatsApp links are unchanged; they need a real phone to confirm.

## 4. Owner steps

1. **Run `supabase/upgrade-stage-6.sql` first** (see the stage 6 report). The new app needs it.
2. **Vercel login, link and variables**, in the project folder:

```powershell
npx vercel login
```
```powershell
npx vercel link
```
Then in the Vercel dashboard add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the values in `.env.local`) for **Production and Preview**. For a preview:
```powershell
npx vercel
```
Then check the headers on the preview address, and on a deep link:
```powershell
curl.exe -I https://YOUR-PREVIEW-ADDRESS/clients/abc
```
Expect status 200, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow` and `Strict-Transport-Security`.

3. **Supabase → Authentication → URL Configuration:** set **Site URL** to the production address and add it under **Redirect URLs**. Under **Sign In / Providers**, confirm "Allow new users to sign up" is **off** and anonymous sign-ins are **off**.
4. When you are happy, tell the builder **"deploy"**.
5. **On each iPhone:** open the address in Safari → Share → Add to Home Screen. Open it from the home screen and sign in once (it has its own storage). Check the tab bar and a sheet, Call and WhatsApp a client, create and share a report, then try Airplane mode.
6. **Laptop:** open the address and check the same screens.
7. **A week later:** open the app; you should still be signed in.

**Rollback:** in the Vercel dashboard → Deployments, open the previous one → Promote to Production.

## 5. Results

| Check | Result |
|---|---|
| `npm test` | 304 / 304 on Node 20.19.4 and on Node 24.24.0 |
| Clean build from only the upload files, Node 24.24.0 | passes (`npm ci`, `npm run build`) |
| `node scripts/verify.mjs` | 4848 / 4848 at 360, 390, 768, 1280, 1440 and 1920 px, light and dark; no console errors or CSP violations |
| Contrast script | 0 fails |
| Grep for native controls and dialogs; Supabase calls in components | only the hidden file input and one comment; none |
| Bundle secrets | one JWT, the anon key (`role: anon`); no `service_role`, `sb_secret_`, `.env` values or source maps. Two library authors' emails inside ExcelJS |
| Main chunk after stage 5 | 8.96 kB gzip (was 8.20) |

After the full browser run, two things changed: the `.vercelignore` rules and the offline-cache rule for jsPDF (see the stage 6 report). The build, the export flow (49/49) and the screen-state flow (127/127) were run again afterwards.

Headers as configured in `vercel.json` (not yet seen on a live address): the seven listed in step 2 above, except `Strict-Transport-Security`, which Vercel adds. `robots.txt` disallows everything and the page has a `noindex` meta.

## 6. Screenshots

`docs/screenshots/stage-5/`: every screen at all widths, light and dark, with drawers, sheets and pickers open, every state, the update toast, the offline bar and the emulated home-screen app.

## 7. Open questions and not tested

- Not tested: a real iPhone, a real week away, the real share sheet, Call/WhatsApp from the installed app, Vercel itself.
- Hosting: PLAN §10 item 1 (Vercel Hobby is for non-commercial use) is still open.

## Appendix A: files that upload to Vercel (196)

```
.gitignore
.vercelignore
index.html
package-lock.json
package.json
public/apple-touch-icon.png
public/favicon-32.png
public/favicon.svg
public/pwa-192.png
public/pwa-512.png
public/pwa-maskable-512.png
public/robots.txt
src/App.tsx
src/assets/fonts/Archivo-Regular.ttf
src/assets/fonts/Archivo-SemiBold.ttf
src/assets/fonts/OFL.txt
src/assets/report-logo.png
src/components/forms/README.md
src/components/forms/ads-editor.tsx
src/components/forms/client-form.tsx
src/components/forms/contact-links.tsx
src/components/forms/delete-dialog.tsx
src/components/forms/form-modal.tsx
src/components/forms/invoice-defaults.tsx
src/components/forms/mark-done.tsx
src/components/forms/new-menu.tsx
src/components/forms/packages.tsx
src/components/forms/project-fields.tsx
src/components/forms/project-form.tsx
src/components/forms/unsaved.tsx
src/components/invoices/editor.tsx
src/components/invoices/preview.tsx
src/components/invoices/project-picker.tsx
src/components/invoices/reports-switch.tsx
src/components/invoices/void-pill.tsx
src/components/layout/AppShell.tsx
src/components/layout/card.tsx
src/components/layout/drawer.tsx
src/components/layout/form-overlay.tsx
src/components/layout/form-section.tsx
src/components/layout/grid.tsx
src/components/layout/inline-empty.tsx
src/components/layout/key-figures.tsx
src/components/layout/missing.tsx
src/components/layout/page.tsx
src/components/layout/stage-track.tsx
src/components/project/client-card.tsx
src/components/project/delivery.tsx
src/components/project/header.tsx
src/components/project/invoices.tsx
src/components/project/notes.tsx
src/components/project/payments.tsx
src/components/project/requirement.tsx
src/components/project/revisions.tsx
src/components/project/scripts.tsx
src/components/project/stage-menu.tsx
src/components/reports/backup-card.tsx
src/components/ui/avatar.tsx
src/components/ui/banner.tsx
src/components/ui/bottom-sheet.tsx
src/components/ui/button.tsx
src/components/ui/calendar.tsx
src/components/ui/card.tsx
src/components/ui/checkbox.tsx
src/components/ui/combobox.tsx
src/components/ui/confirm-dialog.tsx
src/components/ui/data-table.tsx
src/components/ui/date-picker.tsx
src/components/ui/date-range-picker.tsx
src/components/ui/dialog.tsx
src/components/ui/divider.tsx
src/components/ui/dropdown-menu.tsx
src/components/ui/duration-input.tsx
src/components/ui/export-panel.tsx
src/components/ui/fab.tsx
src/components/ui/field.tsx
src/components/ui/file-upload.tsx
src/components/ui/filter-chips.tsx
src/components/ui/index.ts
src/components/ui/input.tsx
src/components/ui/install-panel.tsx
src/components/ui/link-button.tsx
src/components/ui/list-row.tsx
src/components/ui/logo.tsx
src/components/ui/month-switcher.tsx
src/components/ui/multi-select-chips.tsx
src/components/ui/nav.tsx
src/components/ui/page-header.tsx
src/components/ui/pills.tsx
src/components/ui/popover.tsx
src/components/ui/portal.ts
src/components/ui/progress.tsx
src/components/ui/radio-group.tsx
src/components/ui/reminder-row.tsx
src/components/ui/return-focus.ts
src/components/ui/section.tsx
src/components/ui/segmented-control.tsx
src/components/ui/select.tsx
src/components/ui/skeleton.tsx
src/components/ui/sortable-list.tsx
src/components/ui/spinner.tsx
src/components/ui/stat-tile.tsx
src/components/ui/states.tsx
src/components/ui/stepper.tsx
src/components/ui/switch.tsx
src/components/ui/tabs.tsx
src/components/ui/text-bits.tsx
src/components/ui/toast.tsx
src/components/ui/today-card.tsx
src/components/ui/tooltip.tsx
src/components/update-prompt.tsx
src/index.css
src/lib/ads.ts
src/lib/auth.tsx
src/lib/calendar-text.ts
src/lib/cn.ts
src/lib/constants.ts
src/lib/database.types.ts
src/lib/dates.ts
src/lib/files.ts
src/lib/format.ts
src/lib/install.ts
src/lib/invoices/create.ts
src/lib/invoices/from-project.ts
src/lib/invoices/layout.ts
src/lib/invoices/model.ts
src/lib/invoices/pdf.ts
src/lib/invoices/samples.ts
src/lib/keyboard.ts
src/lib/layout.ts
src/lib/offline.ts
src/lib/overlay-history.ts
src/lib/overlays.ts
src/lib/paging.ts
src/lib/project-rules.ts
src/lib/pwa.ts
src/lib/queries/README.md
src/lib/queries/ads.ts
src/lib/queries/base.tsx
src/lib/queries/clients.ts
src/lib/queries/invoices.ts
src/lib/queries/packages.ts
src/lib/queries/payments.ts
src/lib/queries/projects.ts
src/lib/queries/reminders.ts
src/lib/queries/reports.ts
src/lib/queries/revisions.ts
src/lib/queries/scripts.ts
src/lib/queries/settings.ts
src/lib/reachability.ts
src/lib/reminders.ts
src/lib/reports/README.md
src/lib/reports/backup-due.ts
src/lib/reports/backup.ts
src/lib/reports/build-report.ts
src/lib/reports/create.ts
src/lib/reports/pdf.ts
src/lib/reports/ranges.ts
src/lib/reports/run-backup.ts
src/lib/reports/words.ts
src/lib/reports/xlsx.ts
src/lib/schemas/index.ts
src/lib/search.ts
src/lib/standalone.ts
src/lib/supabase.ts
src/lib/unsaved-state.ts
src/lib/useBackup.ts
src/lib/useDocumentTitle.ts
src/lib/useFileExport.ts
src/lib/useMediaQuery.ts
src/lib/useOnline.ts
src/lib/useToday.ts
src/lib/zod.ts
src/main.tsx
src/routes/client-detail.tsx
src/routes/clients.tsx
src/routes/dev-ui.tsx
src/routes/home.tsx
src/routes/invoice-detail.tsx
src/routes/invoice-doc.ts
src/routes/invoice-form.tsx
src/routes/invoices.tsx
src/routes/new-project.tsx
src/routes/not-found.tsx
src/routes/placeholder.tsx
src/routes/project-detail.tsx
src/routes/reminders.tsx
src/routes/reports.tsx
src/routes/settings.tsx
src/routes/sign-in.tsx
src/theme/theme.tsx
src/theme/tokens.css
src/vite-env.d.ts
tsconfig.json
vercel.json
vite.config.ts
```

## Appendix B: build output (final, all three stages)

```
dist/manifest.webmanifest                                    0.64 kB
dist/index.html                                              2.96 kB │ gzip:   1.10 kB
dist/assets/report-logo-oVJ7H2TT.png                         8.46 kB
dist/assets/archivo-vietnamese-wdth-normal-rJmnGBSt.woff2   34.46 kB
dist/assets/archivo-latin-ext-wdth-normal-7khWdh9v.woff2    86.24 kB
dist/assets/archivo-latin-wdth-normal-DY7AcnAa.woff2        90.10 kB
dist/assets/Archivo-Regular-CEjv-5P3.ttf                   183.54 kB
dist/assets/Archivo-SemiBold-6DA1dr67.ttf                  186.70 kB
dist/assets/index-BK-p8eew.css                              45.86 kB │ gzip:   9.74 kB
dist/assets/Archivo-Regular-BKohmdJT.js                      0.06 kB │ gzip:   0.08 kB
dist/assets/Archivo-SemiBold-ZWGrbCwn.js                     0.06 kB │ gzip:   0.08 kB
dist/assets/report-logo-mGh7ffYl.js                          0.13 kB │ gzip:   0.14 kB
dist/assets/plus-YbPHY3D7.js                                 0.18 kB │ gzip:   0.17 kB
dist/assets/inline-empty-Bn1BFpWl.js                         0.18 kB │ gzip:   0.17 kB
dist/assets/useDocumentTitle-DffAbEGx.js                     0.20 kB │ gzip:   0.18 kB
dist/assets/paging-DOnNtwZF.js                               0.21 kB │ gzip:   0.19 kB
dist/assets/chevron-right-C5tXVpsb.js                        0.26 kB │ gzip:   0.20 kB
dist/assets/void-pill-5_vSGJ3r.js                            0.26 kB │ gzip:   0.23 kB
dist/assets/ellipsis-CXrBWto2.js                             0.28 kB │ gzip:   0.20 kB
dist/assets/search-x-Cvoto8-W.js                             0.28 kB │ gzip:   0.22 kB
dist/assets/pencil-CLSoFnZg.js                               0.30 kB │ gzip:   0.24 kB
dist/assets/triangle-exclamation-point-CE4rLARc.js           0.35 kB │ gzip:   0.26 kB
dist/assets/useMediaQuery-COy9lDI_.js                        0.35 kB │ gzip:   0.25 kB
dist/assets/trash-CyDsmtGD.js                                0.37 kB │ gzip:   0.24 kB
dist/assets/not-found-dG3spa87.js                            0.37 kB │ gzip:   0.27 kB
dist/assets/avatar-BXSpF-Uu.js                               0.38 kB │ gzip:   0.29 kB
dist/assets/missing-BmypqZ1M.js                              0.39 kB │ gzip:   0.27 kB
dist/assets/reports-switch-D7a5dyHY.js                       0.40 kB │ gzip:   0.28 kB
dist/assets/grid-D5jOtQoh.js                                 0.42 kB │ gzip:   0.24 kB
dist/assets/useToday-B7ghTl8M.js                             0.47 kB │ gzip:   0.28 kB
dist/assets/dates-BhF4BmxI.js                                0.48 kB │ gzip:   0.31 kB
dist/assets/delete-dialog-CpUwLnGW.js                        0.53 kB │ gzip:   0.38 kB
dist/assets/form-section-RDVEs74r.js                         0.53 kB │ gzip:   0.35 kB
dist/assets/filter-chips-C_TyzDX7.js                         0.67 kB │ gzip:   0.43 kB
dist/assets/grip-vertical-njYA0kpc.js                        0.68 kB │ gzip:   0.33 kB
dist/assets/words-BtZUJ0fa.js                                0.77 kB │ gzip:   0.39 kB
dist/assets/constants-CeiR2xy4.js                            0.87 kB │ gzip:   0.43 kB
dist/assets/model-D2rQgly6.js                                0.92 kB │ gzip:   0.64 kB
dist/assets/segmented-control-B-deyo6f.js                    0.97 kB │ gzip:   0.57 kB
dist/assets/stepper-mWJSH8T7.js                              1.01 kB │ gzip:   0.63 kB
dist/assets/switch-BORE7jJp.js                               1.02 kB │ gzip:   0.56 kB
dist/assets/packages-DqcZFaIJ.js                             1.04 kB │ gzip:   0.49 kB
dist/assets/project-rules-bfLLrRxI.js                        1.05 kB │ gzip:   0.49 kB
dist/assets/card-aFzpq7W-.js                                 1.06 kB │ gzip:   0.59 kB
dist/assets/pdf-Con0AOrK.js                                  1.07 kB │ gzip:   0.66 kB
dist/assets/stat-tile-C9A5i4EK.js                            1.11 kB │ gzip:   0.59 kB
dist/assets/multi-select-chips-BO7n7x4N.js                   1.15 kB │ gzip:   0.70 kB
dist/assets/link-button-BQLkse5Y.js                          1.15 kB │ gzip:   0.65 kB
dist/assets/rolldown-runtime-9C0vUP4u.js                     1.16 kB │ gzip:   0.64 kB
dist/assets/contact-links-DlVRvdRR.js                        1.18 kB │ gzip:   0.62 kB
dist/assets/supabase-CY7ycIaQ.js                             1.21 kB │ gzip:   0.86 kB
dist/assets/field-DFpTLJMK.js                                1.25 kB │ gzip:   0.72 kB
dist/assets/pills-BsO6eLHO.js                                1.27 kB │ gzip:   0.68 kB
dist/assets/text-bits-Bi4A44B1.js                            1.44 kB │ gzip:   0.83 kB
dist/assets/invoices-C_Vkt707.js                             1.74 kB │ gzip:   0.73 kB
dist/assets/sign-in-BvzTfpt1.js                              1.94 kB │ gzip:   0.98 kB
dist/assets/page-BTwU5Z_z.js                                 1.94 kB │ gzip:   0.83 kB
dist/assets/new-menu-iRsSMLmH.js                             2.24 kB │ gzip:   1.15 kB
dist/assets/input-BFg7d9Dq.js                                2.51 kB │ gzip:   1.19 kB
dist/assets/bottom-sheet-ByT7rh1L.js                         2.52 kB │ gzip:   1.19 kB
dist/assets/sortable-list-2ylvR4Tk.js                        2.74 kB │ gzip:   1.39 kB
dist/assets/client-form-BOP9_FRA.js                          2.76 kB │ gzip:   1.24 kB
dist/assets/list-row-DiH8rjTi.js                             2.90 kB │ gzip:   1.26 kB
dist/assets/dropdown-menu-xiuIjuds.js                        2.95 kB │ gzip:   1.40 kB
dist/assets/invoices-BqaX75xM.js                             3.31 kB │ gzip:   1.58 kB
dist/assets/useFileExport-CzENvqNW.js                        3.39 kB │ gzip:   1.57 kB
dist/assets/clients-C_jlaJye.js                              3.59 kB │ gzip:   1.48 kB
dist/assets/ads-editor-DyY9emZp.js                           4.05 kB │ gzip:   1.88 kB
dist/assets/combobox-DbHiChah.js                             4.09 kB │ gzip:   1.89 kB
dist/assets/date-picker-Bd_R3XgL.js                          4.54 kB │ gzip:   2.07 kB
dist/assets/invoice-detail-BVgwvhR9.js                       4.61 kB │ gzip:   2.12 kB
dist/assets/projects-C9XChU9w.js                             5.06 kB │ gzip:   1.89 kB
dist/assets/button-CGWMXpIO.js                               5.34 kB │ gzip:   2.44 kB
dist/assets/project-fields-CFwDQRHw.js                       5.53 kB │ gzip:   2.26 kB
dist/assets/reminders-DPUZ8DVh.js                            5.73 kB │ gzip:   2.30 kB
dist/assets/clients-BwnBwkh-.js                              5.84 kB │ gzip:   2.57 kB
dist/assets/invoice-doc-BvyquzeC.js                          6.01 kB │ gzip:   3.01 kB
dist/assets/reports-DOA_Oiky.js                              6.19 kB │ gzip:   2.61 kB
dist/assets/client-detail-_2jo8Pcv.js                        6.25 kB │ gzip:   2.76 kB
dist/assets/form-modal-Bce5Ngav.js                           6.48 kB │ gzip:   2.92 kB
dist/assets/new-project-Bik2IoTx.js                          6.67 kB │ gzip:   2.79 kB
dist/assets/home-BsmHqpEo.js                                 6.95 kB │ gzip:   2.80 kB
dist/assets/create-DFmFgJqG.js                               7.47 kB │ gzip:   3.17 kB
dist/assets/base-CKseWyM5.js                                 7.54 kB │ gzip:   3.19 kB
dist/assets/payments-BybDZ6aq.js                             8.34 kB │ gzip:   3.32 kB
dist/assets/reminders-BwMzXYqY.js                            9.51 kB │ gzip:   3.70 kB
dist/assets/settings-DFsViNMv.js                            11.93 kB │ gzip:   4.71 kB
dist/assets/invoice-form-B1nyXo6t.js                        12.11 kB │ gzip:   4.84 kB
dist/assets/index-BgIqBbQ2.js                               29.27 kB │ gzip:  11.57 kB
dist/assets/purify.es-D0l3hBMH.js                           30.45 kB │ gzip:  12.11 kB
dist/assets/pdf-7JAatmU1.js                                 33.71 kB │ gzip:  11.11 kB
dist/assets/project-detail-D0_ZkOgu.js                      34.99 kB │ gzip:  11.01 kB
dist/assets/vendor-query-C2tkmoHn.js                        36.45 kB │ gzip:  10.62 kB
dist/assets/vendor-dates-BELFq8Rm.js                        40.00 kB │ gzip:   9.30 kB
dist/assets/zod-i6q8TrKu.js                                127.63 kB │ gzip:  38.58 kB
dist/assets/vendor-radix-BtpmhDNk.js                       139.51 kB │ gzip:  43.77 kB
dist/assets/index.es-BuRb0sw8.js                           151.29 kB │ gzip:  48.81 kB
dist/assets/html2canvas-wHGU5k5N.js                        198.82 kB │ gzip:  46.37 kB
dist/assets/vendor-supabase-Dp26YL8v.js                    203.08 kB │ gzip:  51.90 kB
dist/assets/vendor-react-PJDXoPFE.js                       313.84 kB │ gzip:  99.04 kB
dist/assets/jspdf.es.min-BQRMuJ3n.js                       398.25 kB │ gzip: 129.11 kB
dist/assets/xlsx-ButYJG3I.js                               930.31 kB │ gzip: 257.30 kB
precache  98 entries (1382.39 KiB)
```
