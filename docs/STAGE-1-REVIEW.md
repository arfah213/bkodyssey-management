# Stage 1 review (architect)

Reviewed 2026-12-17 against `docs/PLAN.md` and `docs/BUILDER-STAGE-1.md`.

## Verdict: **Approved, with conditions**

The foundation is strong. Stage 2 can start once **gate A** is done. The fixes in **B** go at the start of the stage 2 prompt.

## What I checked myself (not just the report)

| Check | Result |
|---|---|
| `npm test` | 44/44 pass (re-run by me) |
| `npm run build` | Passes. Bundle 216 KB gzipped, as reported. |
| SQL: tables, enums, view, indexes vs PLAN §4 | Match. Composite `(id, owner_id)` foreign keys are a good addition. |
| RLS on all 7 tables, `anon` revoked, policies per command, `(select auth.uid())` | Correct |
| View `security_invoker = true`, `anon` revoked | Correct |
| Storage bucket private, 25 MB, path-prefix policies | Correct |
| `setup.sql` = the 3 migrations | Same content. Note: running `node scripts/combine-sql.mjs` rewrites `setup.sql`. I ran it once; the output was identical. |
| No service-role key in `src`, config or `dist` | None found |
| `/dev/ui` in production build | Not present (route only exists when `import.meta.env.DEV`) |
| Native controls (`<select>`, date/checkbox/radio inputs, visible file input, `alert`/`confirm`/`prompt`) | None. The only file input is hidden behind the custom drop zone. |
| Raw hex outside `src/theme/tokens.css` | None |
| `vercel.json`: rewrite, headers, CSP with inline-script hash | Correct. The build-time CSP meta narrows to the exact Supabase origin. |
| `noindex`, `robots.txt`, iOS meta, pre-paint theme script | Present |
| Contrast script | Confirms the 5 failing pairs listed in the report |
| Screenshots | Light and dark are real and distinct. Sign-in, shell and `/dev/ui` look like PLAN §6. |

## A. Gate before stage 2 (owner)

**Status 2026-12-17: passed (signed-out checks).** Run by the architect against the real project with the anon key:
- the key is `anon`
- all 8 tables and views return 42501
- storage list is empty
- sign-ups are disabled, and anonymous sign-ins are off

Not yet confirmed: staying signed in after reopening the tab, and the optional second-user check. The owner checks both during stage 2.

1. Follow report section 3: create the Supabase project, run `supabase/setup.sql`, add your user, **turn off sign-ups**.
2. Run the RLS proof in report section 4 and paste the output to the architect. **Every anon line must be a permission error or `[]`.** RLS so far has only been tested against a stand-in Postgres, not real Supabase.
3. Sign in on `npm run dev` with your real user. Check that it stays signed in after closing and reopening the tab.

## B. Fixes for the builder (do first in stage 2)

1. **Contrast tokens.** Apply the builder's passing values. PLAN §6.1 is already updated:
   - light `--text-subtle` `#75726A`
   - light `--success` `#297C4E`
   - light `--neutral` `#716E67`
   - light `--danger` `#C23F2E`
   - dark `--neutral` `#868C94`

   Re-run `scripts/contrast.mjs`: 0 fails.
2. **Segmented control overflows when narrow.** On `/dev/ui` at 390 px, labels collide ("SystemLight"). Segments must keep padding and never overlap. Test it at a 160 px container width.
3. **Off-state contrast.** The dark switch track in the off position is nearly invisible, and unchecked checkbox and radio borders are faint. These need 3:1 against their background (new rule in PLAN §6.1). Add `--control-border` if needed, and add it to the contrast script.
4. **After sign-in, return to where the user was going.** The gate stores `state.from`, but sign-in always goes to `/`.
5. **Lock down helper functions.**
   - Revoke `execute` on `public.local_today()`, `public.set_updated_at()` and `public.set_script_version()` from `anon` and `public`, in a new migration (`…000004_function_grants.sql`).
   - Regenerate `setup.sql`, and keep it runnable on an empty project.
6. **Route-level code splitting.** Lazy-load route components so the first load doesn't carry every screen. The report libraries stay lazy, as planned for stage 4.
7. **`app_settings` row.** The first sign-in must create the owner's row (upsert on `owner_id`). Stage 2 reads and writes it.

## C. Decisions

| Item | Decision |
|---|---|
| Contrast values | **Accepted** (builder's proposal). PLAN §6.1 updated. |
| Design choices where §6 was silent (ink-filled selected states, sidebar bar, extra tokens, stage pill colors) | **Accepted.** They keep yellow scarce, as intended. |
| Sign out this device only | **Accepted** |
| Hand-written `database.types.ts` | Accepted for now. Once a real project exists, generate the types from it and compare. |
| `npm audit` (4 moderate, build-tool only) | Accepted. Nothing ships to the browser. |
| Node 20 (end of life) | **Owner to decide.** Recommendation: install Node 24 LTS before stage 2. Then the builder updates the libraries to the versions Node 20 couldn't run, and sets Vercel's Node version to match. |
| Vercel Hobby (non-commercial) | Still open (PLAN §10) |

## D. Not reviewed yet

- Behavior on a real iPhone (Safari, home-screen install, safe areas, iOS keyboard). This is checked at stage 5, but a quick look on one phone during stage 2 is advised.
- Real Supabase (gate A).
