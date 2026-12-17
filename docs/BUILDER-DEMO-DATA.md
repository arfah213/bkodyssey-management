You are the builder for **Bkodyssey**. Stage 3 is approved, and its SQL is live on the owner's Supabase project (checked 2026-12-17). Before stage 4, the owner wants **demo data** in the real project, to test Home, Reminders and the project pages properly. Later, **only when the owner says "delete"**, all of it comes out again.

This is a small task, not a stage. **Don't change app code**, `docs/PLAN.md`, migrations or `setup.sql`.

## What to deliver

| File | What it is |
|---|---|
| `supabase/demo/seed-demo.sql` | Pasted into the SQL Editor; adds the demo data |
| `supabase/demo/delete-demo.sql` | Removes every demo row and nothing else. Write it now; **the owner runs it only when they decide to.** |
| `docs/DEMO-DATA.md` | Short owner guide: what's in the demo, how to run each script, what to check |

## Rules

1. **No git.** The service-role key is never used, and no keys or emails go in any file.
2. **The SQL Editor runs as `postgres`, where `auth.uid()` is empty.** So:
   - Find the owner's id **in the script**: `select id from auth.users`.
   - **Stop with a clear error unless there's exactly one user.** Don't write any email address into the script.
   - Set `owner_id` explicitly on **every** insert. The `default auth.uid()` would be null there.
   - Don't call `set_ads_mode` or `save_project_ads`; they also rely on the default. Insert `project_ads` rows directly, and let the sync trigger set the totals.
3. **Every demo row must be findable, so the delete can't touch real data.**
   - Demo clients and packages get fixed ids starting `dededede-`, for example `('dededede-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid`.
   - Every other demo row hangs off a demo client. Deleting a client already cascades to its projects, scripts, payments, revisions and ads.
   - Demo client names end in " (demo)", so they're obvious in the app.
4. **One transaction per script** (`begin; … commit;`).
5. **The seed refuses to run twice.** If any `dededede-` client exists, stop with "Demo data is already there".
6. **No files in Storage.** Scripts are text only, so the delete has no files to clean up.
7. **Don't touch `app_settings`,** including `last_backup_at` and `follow_up_after_days`, or any existing row.
8. **Dates are relative to `public.local_today()`,** so the reminders look right whichever day the seed runs.
9. **Phone numbers must be clearly fake:** the pattern `0300 0000 0NN`. `docs/DEMO-DATA.md` must warn the owner not to tap Call or WhatsApp on demo clients.

## What the demo should contain

About **40 clients and 80 projects**, with realistic Pakistani business names, requirements and amounts in Rs. Spread them so every screen has something to show:

- **History:** project dates spread over the **last 6 months**, so Home's month switcher shows different numbers each month. Use inquiries, accepted, refused (with `refused_on` and a reason), deliveries on time and late, and payments.
- **Every stage**, inquiry through completed, plus refused and cancelled.
- **Both ad modes:**
  - uniform projects with duration and unit price
  - at least 8 itemized projects with 2–6 ads each: different durations and prices, some ads delivered
  - some projects linked to the 3 demo packages
- **Every reminder type in every bucket:** Overdue, Today, Tomorrow, This week and Later.
  - deliveries due
  - payments pending, including **completed-but-unpaid**
  - products awaiting
  - follow-ups, including one with no follow-up date
  - projects with one open revision and with several
  - shoots today and ahead
- **Payments:** advance, partial and final, with methods and invoice or transaction numbers. Include fully paid projects, partly paid ones, unpaid ones and one with a discount.
- **Scripts:** v1 and v2 on some projects, with `sent_on` dates that drive follow-ups.
- **Edge cases:** a project with no price, one with no delivery due date, a client with several projects, and a client whose only project was refused.
- **Activity dates:** give clients and projects past `created_at`/`updated_at` values, so the clients list isn't all "active today". Insert them directly; the `updated_at` trigger runs only on update.
- **Consistency:** the data must obey the stage rules in `src/lib/project-rules.ts`. For example, delivered projects have `delivered_on`, and completed projects have all their ads delivered.

**The seed ends with one `select`** that shows counts per table, plus the result of `public.period_summary` for this month, so the owner sees it worked.

## The delete script

- Same owner check as the seed.
- **Before deleting, it stops with an error if any non-demo project uses a demo package.** Otherwise that real project would quietly lose its package.
- It deletes demo clients (which cascades) and then demo packages.
- **It ends with one `select`** showing what was removed and confirming that 0 `dededede-` rows remain.
- Real rows, settings and Storage are untouched.

## Test it before handing over

Against your local test database:
1. Add one "real" client with a project, a payment and an itemized ad.
2. Run the seed and check the counts.
3. Run the seed again; it must stop.
4. Run the delete.
5. Check that the "real" rows are all still there, identical, and that 0 demo rows remain.
6. Run the delete again; it must do nothing harmful.

Then load the app on the seeded local data. Take screenshots of Home, Reminders and the Clients list at 390 and 1440 px, light, into `docs/screenshots/demo/`, so the owner knows what to expect.

## Report

Reply with:
- the file list
- the test results above
- the counts the seed creates
- anything you couldn't follow

**Don't run anything against the real project.** The owner pastes the seed into the SQL Editor themselves.
