# Review: stages 5, 5.5 and 6

**Verdict: approved.** There are two small fixes to make before deploying (section 4). Neither blocks your testing.

Reviewed on 2026-12-17 against `STAGE-5-REPORT.md`, `STAGE-5.5-REPORT.md`, `STAGE-6-REPORT.md` and the code as it stands.

## 1. What I checked myself

| Check | Result |
|---|---|
| `npm test` | 304 / 304 |
| `npm run build` | passes; main chunk 11.57 kB gzip |
| Offline cache (`dist/sw.js`) | jsPDF, html2canvas, purify, the Excel chunk and the PDF fonts are **not** cached; only the app's own woff2 fonts are |
| CSP | the hash matches the inline script in `dist/index.html`; the policy isn't looser. The build-time meta tag names the exact Supabase origin |
| Secrets | no `service_role` or `sb_secret_` in `dist`; no source maps |
| Contrast script | 0 fails |
| Grep for native controls and dialogs | clean. The only hit, `confirm()` in `unsaved-state.ts`, is a callback parameter, not `window.confirm` |
| Supabase calls inside components and routes | none |
| **Your real payment details** | I searched the whole project (not `node_modules`, not `docs/reference/`) for the reference invoice's account name and account number: **0 matches**. Only the payment-method name matches, because it's an option in the app's payment list. `invoice-compare.png` covers your values |
| Live database, signed out | `invoices`, `invoice_items`, `invoice_overview`, `create_invoice`, `void_invoice`, `invoice_number`: all **42501** (refused). Stage 6 SQL is applied on the real project |

## 2. Invoice PDF against your reference

I rendered `docs/samples/invoice-reference-match.pdf` and your reference side by side, and compared every text item's position, font and size.

- **Identical**, apart from the logo you asked for: the name and tagline move right to x 97, with the logo before them. All other text is within 0.5 pt, with the same font, size and colour. Bullets render as bullets in both.
- I accept the builder's choice to follow the reference where my measurements differed by under 1 pt. The plan now says the reference wins.
- Other samples:
  - **Itemized with discount:** the discount row shows "– PKR 2,500".
  - **Two pages:** the table header repeats on page 2, and "Page 1 of 2" appears.
  - **Void:** a light diagonal "VOID" watermark.
  - All three use made-up payment values.
- Invoice numbers look right, for example `BKO-171226-K7QM`.
- **Note:** an itemized invoice with about 6 or more ads goes to 2 pages, and the total and payment details may land alone on page 2. That's correct pagination, not a fault. Use "same duration and price" (one row) when you want a single page.

## 3. Screens

I viewed these at 360, 390, 768, 1280, 1440 and 1920 px, in light and dark:
- the invoice list
- new invoice, from a project and blank
- the phone preview sheet
- the invoice detail, including void
- the project page's Invoices card
- Settings → Invoice defaults
- Home at 130% text
- a sheet with the keyboard open

Findings:
- **Laptop:** the form is on the left and a live preview on the right. It's roomy, not cramped.
- **Phone:** Preview · Cancel · Create invoice sit at the bottom, and the preview opens as a full sheet.
- **Tablet (768):** Reports · Invoices segment, the same as phone. Accepted: the tablet uses the tab bar, and the plan now says so.
- **360 px with 130% text:** the tab labels fit.
- **Keyboard open:** Save and Cancel stay visible above it.
- The full-page screenshots hide the tab bar on purpose. The viewport-sized ones show it.

## 4. Fixes before deploy (small)

1. **Make "void" final in the database.**
   - Today only `update_invoice` refuses to change a void invoice. A direct table update could still set a void invoice back to `issued` or change its items.
   - Add a trigger with three rules:
     - `status` can go from `issued` to `void`, never back.
     - A void invoice's other columns can't change.
     - `invoice_items` of a void invoice can't be inserted, updated or deleted.
   - Ship it as `supabase/upgrade-stage-6.1.sql` (one transaction), plus a database test for each rule.
2. **Preview before saving:** the Invoice number cell is empty. In the on-screen preview only, show "Given when saved" in muted text. The PDF is unchanged, since it's only made after saving.

## 5. Choices from the reports, decided

| Report item | Decision |
|---|---|
| Our own update prompt instead of the plugin's | Accepted. It protects unsaved typing |
| Back on Home retraces earlier pages before leaving | Accepted. That's normal browser behaviour |
| Shortcuts open with Home underneath | Accepted |
| Discount printed with a dash, Helvetica only (no Urdu) | Accepted. Urdu would need a different font from your reference; keep English for now |
| Invoice edits blocked once the project is cancelled or refused | Accepted. It can still be voided and printed |
| `npm audit`: 8 findings, all through ExcelJS | Accepted, the same as in stage 4. Only `uuid` is in a loaded chunk, and only its unaffected `v4` is called |

## 6. Still open (yours)

1. **Hosting terms:** Vercel Hobby is meant for non-commercial use (PLAN §10 item 1).
2. **Preview deploy and headers:** stage 5 report, owner step 2.
3. **Supabase URL configuration:** owner step 3.
4. **Invoice defaults:** enter your real payment details in Settings, in the app only.
5. **"deploy":** say it when you're happy.
6. **Real devices:** test on an iPhone and an Android phone after deploy (the owner steps in both reports).
