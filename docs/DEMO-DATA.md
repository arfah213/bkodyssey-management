# Demo data

Made-up clients and projects for trying Home, Reminders and the project pages on your real project.

> **Do not tap Call or WhatsApp on a demo client.** The numbers (`0300 0000 0NN`) are made up.

## Add it

1. Supabase → **SQL Editor** → new query.
2. Paste all of `supabase/demo/seed-demo.sql` and press **Run**. If Supabase warns about the query, confirm.
3. You get one row of counts: **40 clients, 80 projects, 3 packages**, 21 ads, 27 scripts, 85 payments, 7 revisions.
4. Reload the app.

It runs once. A second run stops with "Demo data is already there". It also stops if your project has more than one user. In both cases nothing changes.

## What to check

On the day you add it (your own data adds to these figures):

| Screen | You should see |
|---|---|
| Home, Today card | 1 delivery today, 7 overdue, 5 payments pending, 2 follow-ups due, 1 shoot today |
| Home, this month | 25 inquiries, 18 accepted / 2 refused, Rs 758,000 collected, Rs 551,000 outstanding, 38 active. The month figures depend on the day, because older dates fall into the previous month |
| Home, month switcher | Different figures for each of the last six months |
| Reminders | 41 items, in Overdue, Today, Tomorrow, This week and Later |
| Clients | Names ending in "(demo)", with last activity spread over months |

Things worth opening:

| Try | Client |
|---|---|
| A client with several projects | Ayesha Khan |
| A client whose only project was refused | Rizwan Shabbir |
| Ads priced one by one | Yasir Abbas ("Delivery: tomorrow") |
| Completed but unpaid | Kiran Bashir |
| Several open revisions | Mahnoor Tariq |
| A follow-up with no date | Noor Fatima |

Project titles in the demo say what they are for, such as "Delivery: overdue".

`docs/screenshots/demo/` shows Home, Reminders and Clients as they should look, at phone and laptop width.

**Dates move on.** They are set relative to the day you run the script. A few days later, "today" items show as overdue. That is expected. A shoot is never overdue: it drops off once its day has passed.

## Remove it

Only when you want it gone: paste all of `supabase/demo/delete-demo.sql` into the SQL Editor and run it. The result shows what was removed, and `demo_rows_left` must be **0**.

**Everything under a "(demo)" client is removed, including anything you added there yourself**, such as a test payment or invoice. Keep real work under your own clients.

It stops without removing anything if:
- one of your own projects uses a "(demo)" package (pick another package on it first)
- you attached a script file to a demo project (delete that script in the app first, so the file doesn't stay in Storage)

Your own clients, settings and files are never touched.
