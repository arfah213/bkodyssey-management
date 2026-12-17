# Stage 2 report: Clients and projects

Built 2026-12-17. Stage 3 has not been started. No git repository, no deploy, `docs/PLAN.md` not edited, stage 1 migrations not edited.

**Do this first:** run `supabase/upgrade-stage-2.sql` (section 4). The app's client list does not work on your project until you do.

## Status

| Check | Result |
|---|---|
| `npm run build` | Passes |
| `npm test` | 86 of 86 |
| `node scripts/verify.mjs` | 257 of 257, at 390 and 1280 px, light and dark |
| `node scripts/contrast.mjs` | 0 fails |
| `npm audit --omit=dev` | 0 vulnerabilities |
| **Against your real Supabase** | **Not run.** I don't sign in with your account. |
| **Real iPhone / Safari** | **Not tested**, including swipe-down and opening a script file. |

The browser checks use `scripts/mock-supabase.mjs`: the real migrations in an in-process Postgres with RLS on, behind a hand-written imitation of the API and Storage. It proves the app's flows and the SQL. It does not prove that real PostgREST and Storage accept every request.

## 0. Pre-checks

- `.env.local` points at a real Supabase project with an `anon` key. The review records the signed-out RLS check as passed.
- `node -v` is **20.19.4**, so library versions are unchanged. Node 20 is past end of life; installing Node 24 LTS is still recommended.

## 1. Review fixes

| # | Fix | Proof |
|---|---|---|
| 1 | Contrast tokens | `node scripts/contrast.mjs` ends with `0 fails` |
| 2 | Segmented control | Segments keep their padding and wrap. Checked at 160 px with four options (`dev-ui-choosing.png`) |
| 3 | Off-state borders | New `--control-border`: light 3.42 / 3.63, dark 3.99 / 3.61 (needs 3:1), in the contrast script |
| 4 | Return after sign-in | Same-app paths only. Browser check "sign in returns to the page asked for", plus a unit test |
| 5 | Function grants | `…000004_function_grants.sql`. Tests: `anon` cannot execute the three functions; a signed-in insert and update still get defaults and triggers |
| 6 | Code splitting | Main chunk for the same code: **1,002 kB (296 kB gzip) unsplit → 697 kB (204 kB) split**. Stage 1 was 730 kB (216 kB). `zod` (121 kB) is a separate chunk. Needed `"sideEffects": ["*.css"]` in `package.json` |
| 7 | `app_settings` row | Created after sign-in by `useSettings()`. Browser check "settings row is created on first sign-in" |

The build still warns about a chunk over 500 kB. It is React, the router, Supabase and Radix.

## 2. What was built

```
supabase/migrations/…000004_function_grants.sql
supabase/migrations/…000005_overviews.sql    is_billable, client_overview, phone_search, indexes
supabase/upgrade-stage-2.sql                 the two above, for your existing project
src/lib/queries/     base, clients, projects, packages, scripts, payments, revisions, settings
src/lib/schemas/     one zod schema per form
src/lib/             dates, search, project-rules, files, constants, useOnline
src/components/forms/    unsaved guard, form modal, client, project, packages, new menu, delete dialog
src/components/project/  header, requirement, scripts, payments, delivery, revisions, notes
src/routes/          clients, client-detail, project-detail, settings (rebuilt); home has the New button
scripts/             seed-dev, seed-check, mock-supabase; verify extended
```

**New in `src/components/ui/`, all on `/dev/ui` under "Stage 2":** `LinkButton`, `IconLink`, `FloatingButton`, `Banner`, `DataTable`, `Section`, `DetailList`, `TagList`, `BalanceBadge`, `SaveStatus`, `ClampText`.

**Extended:** menu items can be checked; the stepper's cap is optional; a file chip can open its file; list rows take a badge; confirm dialogs can be disabled; bottom sheets close on swipe-down.

## 3. Deviations and choices

**Search index.** The trigram index is **not used** for a signed-in user. With RLS on, Postgres won't use an index for `ILIKE`, because the operator is not "leakproof". Without RLS the same query does use it (section 6). The only way round it is a function that bypasses RLS, which I didn't do. At 500 clients the search takes about 1.5 ms.

**Database.** `clients.phone_search` is a new generated column (digits without `+92` or a leading `0`). Phone search and the duplicate warning use it.

**Where the prompt didn't say**
- Price and discount are edited from **Price** in the Payments section. Total price also appears in the Requirement form, because picking a package changes it.
- **Refused** is saved from its dialog, so Cancel keeps the old stage.
- The stage picker is a menu with a tick on the current stage, opened from the pill.
- The theme is now saved to `app_settings` too, so it follows you between devices.
- A payment refreshes the client lists and counts as a whole, not one row.

**Layout changes made after looking at screenshots**
- Sort sits beside the search box on phones, so the filter chips get the full width.
- Toasts move to the top while a sheet or dialog is open on a phone, so they never cover Save.
- Cancel and Save stay pinned at the bottom of long sheets.

**By the spec, but may surprise you:** a completed project that is still unpaid counts under **Has balance**, but its client is not under **Active**.

## 4. Your steps

**1. Run the new SQL.** Supabase → SQL Editor → paste all of `supabase/upgrade-stage-2.sql` → Run. It is one transaction, so a failure changes nothing. Don't run `setup.sql` on this project; it is only for an empty one.

**2. Check the new view is closed to signed-out users.** This must return a permission error (`42501`):

```powershell
$env_ = @{}; Get-Content .env.local | Where-Object { $_ -match '^(\w+)=(.*)$' } | ForEach-Object { $env_[$Matches[1]] = $Matches[2].Trim('"') }
curl.exe -s "$($env_.VITE_SUPABASE_URL)/rest/v1/client_overview?select=*" -H "apikey: $($env_.VITE_SUPABASE_ANON_KEY)"
```

**3. Try it on one iPhone** (same Wi-Fi). Open the "Network" address that this prints, and allow Node through the Windows firewall if asked:

```powershell
npm run dev -- --host
```

Add a client, a project, a payment and a script with a file, then open the file.

**4. Optional test data** (500 clients, 800 projects). It asks for your email and password, stores neither, and marks every row `[seed]`:

```powershell
node scripts/seed-dev.mjs
```
Remove it again (only marked rows; a seeded client that has gained your own project is kept):
```powershell
node scripts/seed-dev.mjs --remove
```
If you edit a seeded row and delete its `[seed]` note, it is treated as yours and stays.

## 5. Test results

```
> tsc -b && vite build
dist/assets/zod.js      120.74 kB │ gzip:  36.84 kB
dist/assets/index.js    697.13 kB │ gzip: 204.17 kB
✓ built
PWA precache 42 entries (1237.90 KiB)

> vitest run
 Test Files  4 passed (4)
      Tests  86 passed (86)

node scripts/verify.mjs      257/257 checks passed
node scripts/contrast.mjs    0 fails
```

**Grep of `src/`** for `<select`, `type="date|datetime-local|month|checkbox|radio|file"`, `alert(`, `confirm(`, `prompt(` and raw hex in `.tsx`: the only hits are the hidden file input in `ui/file-upload.tsx` and the words "Replaces confirm()" in a comment. No component calls Supabase; only `src/lib/` does.

## 6. Client search plan (500 clients, 800 projects, local Postgres)

`node scripts/seed-check.mjs` reproduces this. It also runs the seeder and `--remove`: all marked rows went, and the one unmarked project and its client stayed.

As the signed-in user (RLS on):
```
Limit (actual time=1.283..1.309 rows=5)
  -> Sort  (Sort Key: last_activity_at DESC, c.id)
     -> Nested Loop
        -> Seq Scan on clients c (actual time=0.187..0.599 rows=5)
             Filter: owner_id = auth.uid() AND (name ~~* '%khan foods%' OR business_name ~~* '%khan foods%')
             Rows Removed by Filter: 495
        -> Aggregate (per matching client: projects by projects_client_id_idx, payments by payments_project_id_idx)
Execution Time: 1.476 ms
```
Same search without RLS, sequential scans off:
```
-> Bitmap Heap Scan on clients c
     -> Bitmap Index Scan on clients_search_idx  (name ~~* '%khan foods%')
     -> Bitmap Index Scan on clients_search_idx  (business_name ~~* '%khan foods%')
Execution Time: 2.454 ms
```
The default list (first 50 of the Active filter) took 10.7 ms.

## 7. Screenshots

In `docs/screenshots/stage-2/`, each as `<name>-{phone,laptop}-{light,dark}.png`:
`clients-list`, `clients-empty`, `clients-no-results`, `client-detail`, `new-project`, `project-detail`, `add-payment`, `stage-refused`, `delete-confirm`, `settings-packages`, `offline`.
Components: `dev-ui-stage-2.png`, `dev-ui-choosing.png`.

## 8. Open questions

1. **Search index:** accept that RLS prevents its use, at a few hundred clients?
2. **Active filter:** should a completed, unpaid client also appear under Active?
3. **Node 24 and Vercel Hobby:** both still open from stage 1.
