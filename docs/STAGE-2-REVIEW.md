# Stage 2 review (architect)

Reviewed 2026-12-17 against `docs/PLAN.md`, `docs/BUILDER-STAGE-2.md` and `docs/STAGE-2-REPORT.md`.

## Verdict: **Approved**

Stage 3 can start once the owner's real-project smoke test (A) passes. Items in B go into the stage 3 prompt.

## What I checked myself

| Check | Result |
|---|---|
| `npm test` | 86/86 (re-run) |
| `npm run build` | Passes. Main chunk 697 kB (204 kB gzip), as reported. |
| `scripts/contrast.mjs` | 0 fails |
| Native controls / browser dialogs grep | Clean (only the hidden file input inside `ui/file-upload.tsx`) |
| Supabase calls outside `src/lib/` | None (`App.tsx` only imports `isSupabaseConfigured`) |
| Migration 4 (function grants) | Correct. Trigger functions need no execute grant; `local_today()` is kept for `authenticated` because it's a column default. |
| Migration 5 (overviews) | `is_billable` lists stages explicitly. `client_overview` is `security_invoker`, with `anon` revoked. `phone_search` is a generated column with indexes. Correct. |
| `upgrade-stage-2.sql` = migrations 4 + 5 | Same content |
| **Real project:** upgrade applied? | **Yes.** `client_overview` exists and returns 42501 signed out; `rpc/local_today` returns 42501 signed out. |
| Storage handling | Files are deleted before rows (client, project, script). The new file is uploaded before the row is saved, and removed if the save fails. The old file is removed only after the row stops pointing at it. Signed URLs last 60 s. The tab opens before the await (Safari). Good. |
| Dates | No `toISOString` or UTC conversion anywhere in `src/` |
| Stage rules (`project-rules.ts`) | Match PLAN/prompt: accepted fills the lock date, delivered fills the delivery date and asks about all ads, refused asks for a reason, all with undo |
| Screenshots | Match Studio Paper. Clients table on laptop, project detail on phone. The client list in the screenshot is taken after the test deletes the project, so 0 active / no balance is correct. |

## A. Gate before stage 3 (owner, on the real project)

The builder's flow tests ran against a local imitation of Supabase, so the real API and Storage haven't been exercised yet.

On `npm run dev`, signed in with your real account, preferably on an iPhone (`npm run dev -- --host`):
1. Add a client → a project → a payment → a script **with a PDF** → open the PDF.
2. Change the stage to Refused, then back. Mark a revision done.
3. Close the tab, reopen it: still signed in.
4. Delete the test project, then the test client. In Supabase → Storage → `scripts`, the folder for that project should be gone.

If anything fails, note the step and the message shown. That becomes a fix at the top of stage 3.

## B. For the stage 3 prompt

1. **Requirement section:**
   - Label the chip groups "Ad types" and "Platforms".
   - Show each group's chips in one wrapping row, not one chip per line (phone screenshot).
2. **Phone full-page screenshots** show the fixed tab bar in the middle of the page. That's a capture artifact, not an app bug.
   - Take phone screenshots per viewport, or hide the fixed nav during full-page capture.
   - Confirm the last section isn't covered by the tab bar: bottom padding = tab bar height + safe area.
3. **Bundle (non-blocking):** split vendor code (Supabase, Radix, React Query) into its own chunk, so app updates don't re-download libraries.

## C. Decisions on the open questions

| Question | Decision |
|---|---|
| Search index unused under RLS | **Accepted.** 1.5 ms at 500 clients. Don't add an RLS-bypassing function for this. Revisit only above about 5,000 clients. |
| Should completed-but-unpaid clients be under **Active**? | **No, keep as built.** Active means work in progress. Money owed shows under **Has balance**, and on Reminders as "Payment pending" (stage 3, using `is_billable`). |
| Theme saved to `app_settings` | **Accepted.** It matches PLAN §4 (mirrored locally for first paint). |
| Price and discount edited from the Payments section | **Accepted** |
| Refused saved from its dialog; stage picker as a menu | **Accepted** |
| Node 24, Vercel Hobby | Still open (owner) |
