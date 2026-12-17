# Stage 2.5 review (architect)

Reviewed 2026-12-17 against `docs/PLAN.md` (§4, §5, §6.11) and `docs/BUILDER-STAGE-2.5.md`.

## Verdict: **Approved. Stage 3 resumes.**

The revamp fixes every root cause the owner hit. The project page now reads as a dashboard, forms open correctly at each size, and per-ad pricing is sound in the database. The small items in B go at the top of the stage 3 prompt.

## What I checked myself

| Check | Result |
|---|---|
| `npm test` | 131/131 (re-run) |
| `npm run build` | Passes. App code is 17 kB, and libraries are split into vendor chunks (react 98 kB, supabase 52 kB, radix 44 kB gzip). No size warning. |
| `scripts/contrast.mjs` | 0 fails |
| Native controls grep | Clean |
| Narrow containers | The remaining `max-w-md`/`max-w-lg` are only the loading skeleton, the phone bottom sheet and the confirm dialog, all as intended |
| `upgrade-stage-2.5.sql` = migration 6 | Same content |
| **Real project:** upgrade applied? | **Yes.** `project_ads`, both views and `rpc/set_ads_mode` all return 42501 signed out. Sign-ups are still disabled. |

**SQL review**
- **`project_ads`:** RLS on, `anon` revoked, composite `(project_id, owner_id)` foreign key. Correct.
- **Sync trigger:**
  - acts only while itemized
  - recounts ads, delivered ads and total
  - its execute grant is revoked, which is fine for a trigger
  - correct
- **`set_ads_mode`:**
  - `security invoker`, so another user's project returns "not found"
  - locks the row
  - flips `ads_uniform` before inserting, so the trigger builds the totals
  - the rounding goes to the last ad
  - ads already delivered stay delivered
  - switching back keeps the total and deletes the rows only after the project is uniform
  - correct
- **Backfill:** keeps `updated_at` unchanged by disabling the trigger around it. Good.
- **Views:** dropped and recreated with `security_invoker`, and the grants are restored. Correct.

**Screens checked**
- project uniform at 1920 (light)
- new project at 1920
- per-ad drawer at 1440 (dark)
- project itemized at 390

All are clearly intentional: the 8+4 grid, stage track, key figures, cards, labelled chip rows, and compact empty states.

## A. Owner check on the real project (before or during stage 3)

The flows were tested against the local imitation of Supabase only. On the laptop and an iPhone:
1. Create a project with "Same duration and price" ticked, and one with it unticked.
2. Switch a project both ways: the total stays the same.
3. Reorder ads in the drawer, tick one delivered, and add a payment.

## B. Fixes for the stage 3 prompt

1. **Per-ad save must be all or nothing** (the builder's open question 1: **yes**).
   - Add an RPC `save_project_ads(p_project uuid, p_rows jsonb)`: `security invoker`, `set search_path = ''`, `authenticated` only.
   - It does insert, update, delete and positions in one transaction, and returns the saved rows.
   - The drawer calls it once.
   - Test it with a second user and with bad input (negative price, unknown row id).
2. **Wide screens:** from 1600 px, center the frame in the area right of the sidebar (PLAN §6.11, updated). At 1920 px all the spare space currently sits on the right.
3. **Price per ad shows "Rs 0"** when a package filled the total. Leave it empty, with the "≈ Rs 19,000 each" hint, not 0.
4. **Uniform summary line** in the Ads card: show what's known, for example "5 ads · 30 sec each · Rs 18,400 each · Rs 92,000 total". Leave out the parts that are empty.
5. **Duplicate add actions in empty cards.**
   - Scripts, Payments and Revisions show both a header "+ Add" and an inline "· Add" when empty.
   - Keep the header action, and make the inline text plain ("No scripts yet").
6. **Breadcrumb:** remove the trailing chevron after the last item.

## C. Decisions

| Question | Decision |
|---|---|
| Atomic per-ad save | **Yes**, via RPC (B1) |
| Checkbox or switch | **Checkbox.** PLAN §5 updated. |
| Sidebar 200 px | Accepted |
| Tablet gets the drawer | Accepted |
| Delivered ads stay ticked when itemizing; total never changes on a switch | Accepted |
| Package recorded only in per-ad mode | Accepted |
| Toasts move to the top while an overlay is open | Accepted |
| Node 24, Vercel Hobby | Still open (owner) |
