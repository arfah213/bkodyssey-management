# Stage 2.5 report: UI revamp and per-ad pricing

Built 2026-12-17. Stage 3 has not been started. No git repository, no deploy, `docs/PLAN.md` not edited, earlier migrations not edited.

**Do this first:** run `supabase/upgrade-stage-2.5.sql` (section 4). Without it, project pages and New project do not work on your database.

## Status

| Check | Result |
|---|---|
| `npm run build` | Passes |
| `npm test` | 131 of 131 |
| `node scripts/verify.mjs` | 834 of 834, at 390, 768, 1280, 1440 and 1920 px, light and dark |
| `node scripts/contrast.mjs` | 0 fails |
| `npm audit --omit=dev` | 0 vulnerabilities |
| **Against your real Supabase** | **Not run** |
| **Real iPhone / Safari**, touch dragging | **Not tested** |

The browser checks use the local imitation of Supabase (real migrations and RLS in an in-process Postgres). The new `set_ads_mode` call and the row upsert have not met real PostgREST.

## 1. The root causes

Before and after, same screen at 1920 px, all in `docs/screenshots/stage-2.5/`:

| Problem | Fix | Before | After |
|---|---|---|---|
| Narrow centred column | Frame next to the sidebar, 40 px padding, 1200 / 1320 px | `before-clients-list.png` | `clients-list-1920-light.png` |
| New project in a phone-sized dialog | Full page `/projects/new`; edits in a 560 / 720 px drawer; confirms 440 px | `before-new-project.png` | `new-project-1920-light.png` |
| Settings a thin strip | Section list left, content right; packages in a table | `before-settings.png` | `settings-packages-1920-light.png` |
| Project page a form dump | Breadcrumb, stage track, four key figures, cards in 8 + 4 | `before-project-detail.png` | `project-uniform-1920-light.png` |
| Tiny labels, helper glued to the next label | Labels 13 px; 6 px to field and helper, 20 px between fields | `before-new-project.png` | `new-project-1920-light.png` |

**First check (client counts).** Before any change, a new accepted project showed in the Clients list as 1 active project and Rs 5,000 without a reload. The browser check "client list counts the new project without a reload" now covers it at all widths. The owner's screenshot was most likely taken before the project existed.

**A stage 2 bug found on the way, fixed:** creating a client from the "Add your first client" button did not open the client's page.

## 2. Files

**Database**
- `supabase/migrations/20261217000006_project_ads.sql`: three new `projects` columns, old durations converted, `project_ads` with RLS, the sync trigger, `set_ads_mode`, both views rebuilt with their grants.
- `supabase/upgrade-stage-2.5.sql` (new), `setup.sql` (regenerated).

**Added**
- `src/components/layout/`: `page`, `grid`, `card`, `drawer`, `form-overlay`, `form-section`, `inline-empty`, `stage-track`, `key-figures`
- `src/components/ui/duration-input.tsx`
- `src/components/forms/ads-editor.tsx`, `src/components/project/client-card.tsx`
- `src/routes/new-project.tsx`
- `src/lib/ads.ts` (+ tests), `layout.ts`, `queries/ads.ts`

**Rebuilt**
- `routes/`: project-detail, client-detail, clients, settings, home, placeholder
- `components/project/`: all sections
- `components/forms/`: project-form (now the page body), project-fields, form-modal, packages

`/dev/ui` has a new **Layouts** section (`dev-ui-layouts-*.png`).

**Stage 2 review carry-overs**
- Chips sit in labelled, wrapping rows.
- Full-page screenshots hide the fixed tab bar, and a check confirms the last card clears it.
- Libraries are in their own chunks (section 5).

## 3. Deviations and choices

- **Sidebar is 200 px, was 240.** Needed for 1000 px of content at 1280.
- **Tablet (768–1023 px) gets the drawer**, not the sheet. A sheet there would look phone-sized.
- **Delivered ads stay delivered** when you switch to per-ad rows: the first N rows are ticked. Otherwise the count would drop to zero.
- **The total never changes on a switch.** The stored price per ad is used only if it adds up to the total; otherwise the total is split, the last ad taking the rounding.
- **Package in per-ad mode** is recorded only; prices come from the rows.
- **Adding, removing and reordering ads** happen in the edit drawer. The card shows the table with Delivered ticks and an "Add ad" shortcut.
- **Checkbox, not switch,** for "Same duration and price for every ad" (this prompt and the wireframe; PLAN §5 says "switch").
- **Toasts move to the top while a drawer, sheet or dialog is open**, so they never cover Save.
- **Home** shows "Add your first project" even when projects exist, until stage 3 adds stats. Its button is not yellow, because "New" already is.

**One limit to know about.** Saving from the per-ad drawer takes a few requests, not one transaction. If the connection drops midway, some rows may be saved and others not; you get an error toast, and the totals still match the rows that exist. Creating a per-ad project is all or nothing: if the rows fail, the project is removed.

## 4. Your steps

**1. Run the SQL.** Supabase → SQL Editor → paste all of `supabase/upgrade-stage-2.5.sql` → Run. It is one transaction.

**2. Check the new table is closed to signed-out users.** Both must return a permission error (`42501`):

```powershell
$e = @{}; Get-Content .env.local | Where-Object { $_ -match '^(\w+)=(.*)$' } | ForEach-Object { $e[$Matches[1]] = $Matches[2].Trim('"') }
curl.exe -s "$($e.VITE_SUPABASE_URL)/rest/v1/project_ads?select=*" -H "apikey: $($e.VITE_SUPABASE_ANON_KEY)"
curl.exe -s "$($e.VITE_SUPABASE_URL)/rest/v1/client_overview?select=*" -H "apikey: $($e.VITE_SUPABASE_ANON_KEY)"
```

**3. Try it on the laptop and an iPhone:**

```powershell
npm run dev -- --host
```

- New project with "Same duration and price" ticked, then one with it unticked.
- Switch a project between the two and check the total stays.
- Edit from a drawer, reorder ads, add a payment.

## 5. Results

```
> tsc -b && vite build
index            17.25 kB │ gzip:  6.85 kB
vendor-query     36.45 kB │ gzip: 10.62 kB
zod             120.88 kB │ gzip: 36.92 kB
vendor-radix    139.51 kB │ gzip: 43.76 kB
vendor-supabase 203.08 kB │ gzip: 51.90 kB
vendor-react    310.93 kB │ gzip: 98.04 kB
✓ built, PWA precache 59 entries (1282.26 KiB)

> vitest run
 Test Files  5 passed (5)
      Tests  131 passed (131)

node scripts/verify.mjs      834/834 checks passed
node scripts/contrast.mjs    0 fails
```

Layout assertions included: content at least 1000 px at 1280 and up and filling the frame; drawers at least 560 px from 1024; no form label under 13 px on laptop; the last card above the tab bar; Create project always on screen.

**Grep of `src/*.tsx`** for native controls, browser dialogs and raw hex: only the hidden file input in `ui/file-upload.tsx` and the words "Replaces confirm()" in a comment.

## 6. Screenshots

`docs/screenshots/stage-2.5/`, named `<screen>-<width>-<light|dark>.png`:
`project-empty`, `project-uniform`, `project-itemized`, `new-project` (whole page), `new-project-screen` (with the pinned footer), `drawer-payment`, `drawer-ads`, `clients-list`, `client-detail`, `settings-packages`, `home`, plus `dev-ui-layouts-<width>` and the four `before-*`.

## 7. Open questions

1. Should the per-ad save become a single database function, so it is all or nothing?
2. "Checkbox" or "switch" in PLAN §5?
3. Node 24 and Vercel Hobby are still open.
