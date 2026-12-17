# Stage 6 report: invoice generator

Not deployed and not run against the real Supabase project.

> **Before the new app goes live, run `supabase/upgrade-stage-6.sql`.** Without it the invoice screens show errors and "Export everything" fails, because the backup reads the new tables.

## 1. Files and the migration

- **Database:** `supabase/migrations/20261217000008_invoices.sql`, `supabase/upgrade-stage-6.sql` (one transaction), `setup.sql` regenerated.
- **Logic:** `src/lib/invoices/` (`model`, `from-project`, `layout`, `pdf`, `create`, `samples`, tests), `src/lib/queries/invoices.ts`.
- **Screens:** `routes/invoices`, `invoice-form`, `invoice-detail`; `components/invoices/`; the project page's Invoices card; the Add payment chip; Settings → Invoice defaults; `components/ui/sortable-list.tsx` (list editor, on `/dev/ui`).
- **Changed:** navigation, New menu, backup (two new sheets), `supabase/demo/delete-demo.sql` (removes demo clients' invoices first), `docs/DEMO-DATA.md`.
- **Scripts:** `pdf-extract.mjs`, `invoice-samples.mjs`, `verify-stage6.mjs`.

## 2. Deviations, and why

1. **Positions follow your reference PDF where the written measurements differ**, since it must look exactly like it:

| Element | Brief | Reference (used) |
|---|---|---|
| Top rule | 119.7 | 119.2 |
| Meta table top | 140.4 | 140.04 |
| Service table top | 238.1 | 237.22 |
| Item row baselines | +18.6, +25.6 | +19.5, +26.5 |
| Total box top | 470.4 | 467.91 |
| Payment row rules | 566.8, 590.8 | 564.26, 588.26 |
| Footer rule | 651 | 648.08 |

2. **The discount shows "– PKR 2,000"** with a dash: Helvetica has no minus sign.
3. **Only English and Western European letters print.** Urdu and other scripts would print as "?"; the form warns when that happens.
4. With fewer bullets or no responsibility text, what follows moves up, not only down.
5. The on-screen preview is inline SVG, built from the same layout list as the PDF.
6. Tablets (768–1023 px) use the tab bar in this app, so they get the Reports · Invoices switch, not a sidebar item.
7. The report logo was regenerated at 384 px (the brief asks for at least 300).
8. A database trigger stops an invoice number from ever changing. Invoices cannot be deleted; item rows can be by the signed-in owner, because `update_invoice` runs with the owner's rights.
9. An invoice whose project later becomes cancelled or refused can no longer be edited (the brief's "same checks"). It can still be voided and printed.

## 3. Owner steps

1. Supabase → SQL Editor → paste all of `supabase/upgrade-stage-6.sql` → **Run**.
2. Settings → **Invoice defaults:** enter your payment method, account name and account number → Save.
3. Open an accepted project → **Create invoice** → **Create invoice** → **Create PDF**. Open it beside your original and compare.
4. Make a blank invoice, then **Void** it.
5. Tell the builder "deploy" when you are happy.

## 4. Results

| Check | Result |
|---|---|
| Main chunk | 11.57 kB gzip, +1.8 kB over stage 5.5 (limit 3). Date formatting got its own chunk again, or the bundler would have folded it into the main one |
| `npm test` | 304 / 304, including the database tests: number format, forced clash and retry, every project stage, failed checks change nothing, update keeps the number, void, second user, anon, deleted client, view totals |
| `verify.mjs` | 4848 / 4848 |
| Contrast, grep | 0 fails; clean |
| `npm audit --omit=dev` | unchanged: 8, all through ExcelJS |

**Fixed after the full run:** jsPDF had moved into its own file, which the offline cache did not exclude, so every first visit would have downloaded it (398 kB). It is excluded now, the check covers it, and the export and screen-state flows were run again.

### Position test

Every text item of the reference against ours, in pt. The two moved items are the name and tagline (to x 97, beside the logo). Payment values are made up in ours.

| Text (reference) | Font, size, colour | x, y in reference | Difference x, y |
|---|---|---|---|
| BK ODYSSEY | same | 51.02, 76.35 | 45.98, 0 |
| INVOICE | same | 462.01, 74.35 | 0.24, 0 |
| Digital Marketing & Video Production | same | 51.02, 91.35 | 45.98, 0 |
| INVOICE NUMBER | same | 59.02, 155.04 | 0, 0 |
| DATE | same | 223.43, 155.04 | 0, 0 |
| BILL TO | same | 370.83, 155.04 | 0, 0 |
| BKO-161226-01 | same | 59.02, 182.54 | 0, 0 |
| 16 December 2026 | same | 223.43, 182.54 | 0, 0 |
| Client | same | 370.83, 182.54 | 0, 0 |
| SERVICE DETAILS | same | 57.02, 224.72 | 0, 0 |
| Description | same | 59.02, 256.72 | 0, 0 |
| Qty | same | 308.47, 256.72 | 0, 0 |
| Rate | same | 359.5, 256.72 | 0, 0 |
| Amount | same | 450.2, 256.72 | 0, 0 |
| Professional Video Production Package | same | 59.02, 290.72 | 0, 0 |
| Complete production of 10 videos | same | 59.02, 304.72 | 0, 0 |
| 10 | same | 308.47, 297.72 | 0, 0 |
| PKR 5,000 | same | 359.5, 297.72 | 0, 0 |
| PKR 50,000 | same | 450.2, 297.72 | 0, 0 |
| PACKAGE INCLUDES | same | 57.02, 347.06 | 0, 0 |
| • Script development and scripting sup… | same | 57.02, 366.23 | 0, 0 |
| • Model arrangement | same | 57.02, 380.23 | 0, 0 |
| • Professional video shoot / production | same | 57.02, 394.23 | 0, 0 |
| • Video editing and post-production | same | 57.02, 408.23 | 0, 0 |
| Client's responsibility: | same | 57.02, 429.74 | 0, 0 |
| The client will provide the required b… | same | 147.85, 429.74 | -0.31, 0 |
| by sharing relevant details and feedba… | same | 57.02, 441.74 | 0, 0 |
| TOTAL AMOUNT | same | 61.02, 485.91 | 0, 0 |
| PKR 50,000 | same | 457.99, 491.91 | 0.52, 0 |
| PAYMENT DETAILS | same | 57.02, 530.59 | 0, 0 |
| Payment Method | same | 53.02, 555.76 | 0, 0 |
| (a payment value) | same | 172.08, 554.76 | 0, 0 |
| Account Name | same | 53.02, 579.76 | 0, 0 |
| (a payment value) | same | 172.08, 578.76 | 0, 0 |
| Account Number | same | 53.02, 603.76 | 0, 0 |
| (a payment value) | same | 172.08, 602.76 | 0, 0 |
| Thank you for choosing BK Odyssey. | same | 227.72, 668.91 | 0.35, 0 |

Rectangles and rules: 26 in the reference, 26 in ours, all matched with the same colour and width; largest difference 0 pt.

## 5. Screenshots

`docs/screenshots/stage-6/`: list (empty and filled), new from a project, new blank, preview sheet on phone, detail, void, project card and Settings defaults, at 360, 390, 768, 1280, 1440 and 1920 px, light and dark.

## 6. Samples (`docs/samples/`, made-up payment details)

`invoice-reference-match.pdf`, `invoice-itemized-discount.pdf`, `invoice-two-pages.pdf`, `invoice-void.pdf`, and `invoice-compare.png` (reference, ours, difference; your payment values are covered). The red in the difference image outside the header and payment values is edge smoothing from offsets under 1 pt.

## 7. Open questions

- Should invoices support Urdu text? It would need a different font from the reference's.
