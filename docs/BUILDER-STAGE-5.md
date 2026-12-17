You are the builder for **Bkodyssey**. Stages 1–4 are approved. This prompt covers **stage 5, the last one: polish, the iPhone home-screen app, and the production deploy**. The architect reviews at five widths, and checks the live site, when you finish.

## Read first
1. `docs/PLAN.md`, especially:
   - **§3:** security
   - **§6.7:** mobile basics
   - **§6.9:** component completeness
   - **§6.11:** layout
   - **§8:** hosting
   - **§9:** stage 5
2. `docs/STAGE-4-REVIEW.md`, "Carry into stage 5".
3. **The Home backup banner was removed by the owner. Don't build it again** (PLAN §5). `docs/BUILDER-STAGE-4.md` has it struck through.

If anything here conflicts with PLAN.md, stop and ask.

## Hard rules (unchanged)
1. **No git** until the owner says so.
2. **No new features.** This stage only finishes, fixes and ships what exists.
3. **Never** use the service-role key, and never put it in Vercel settings.
4. **Ask before deleting** anything you didn't create in this stage.
5. **Don't edit `docs/PLAN.md`.**
6. **Studio Paper (§6) and the layout rules (§6.11) apply.**
7. **Never skip custom UI.**
8. **No Supabase calls in components.**
9. **Don't loosen the CSP.**
10. **No database changes.** If one seems needed, stop and ask.
11. **Production deploy happens only after the owner says "deploy"** (Part 6). Preview deploys are fine before that.

---

## Part 1: Carry-overs from the stage 4 review (do first)

1. **Avatar initials use letters only.** "Ayesha Khan (demo)" gives "AK". Also test names with symbols, a single word, and Urdu script (which falls back to its first letter).
2. **Large amounts on phone Home don't wrap.** Scale the number down (`clamp()`). Test with Rs 12,345,678 at 390 px.
3. **Long file names on the Reports page** break at `_` or `-`, or are truncated in the middle, never mid-extension.
4. **`docs/DEMO-DATA.md`**, if it exists: update it for "shoots are never overdue" and the reminder counts. If it doesn't exist, say so in the report.
5. **Re-run `npm audit --omit=dev`.** For each finding, say whether it's in a chunk the browser loads.

## Part 2: iPhone home-screen app (PWA)

1. **Icons and manifest**
   - Check the existing `apple-touch-icon` (180 px), the 192/512 icons and the maskable icon against PLAN §6.8: the yellow mark on ink, with no transparent corners on iOS.
   - **Manifest:**
     - `name` "Bkodyssey", `display: standalone`, `start_url: "/"`, `scope: "/"`
     - `theme_color` and `background_color` follow the light theme
   - **In `index.html`:**
     - `apple-mobile-web-app-capable`, `apple-mobile-web-app-title` "Bkodyssey", and a status bar style that reads well in both themes
     - `theme-color` meta tags with `media="(prefers-color-scheme: …)"` for light and dark
2. **Updates must never lose typing.**
   - Change `registerType: 'autoUpdate'` to the **prompt** mode.
   - When a new version is ready, show a toast: "A new version is ready. **Reload**".
   - **Never reload by itself while a drawer, sheet or form has unsaved changes.**
   - Test it: build twice, keep a drawer open with typed text, and check that the text survives until Reload is pressed.
3. **Caching**
   - The service worker caches only the app shell. **Supabase requests (REST, auth, storage) are never cached** (network only). Prove this with a check.
   - `/dev/ui` is still absent from production.
4. **Offline**
   - The shell still opens.
   - A slim "You're offline" bar appears; it's not a modal.
   - Data areas show their normal error state with Retry.
   - Writes fail with a clear toast; nothing is queued silently.
5. **iPhone standalone quirks**
   - **Safe areas:** use `viewport-fit=cover` and `env(safe-area-inset-*)` on the tab bar, sheets, toasts and the page top (§6.7).
   - **Inputs are 16 px or larger**, so iOS doesn't zoom. Check every input, including the date picker's and search.
   - **No blob downloads in standalone mode.** Opening a blob link there can leave the owner stuck in a viewer with no way back to the app. In standalone mode (`navigator.standalone` or `display-mode: standalone`):
     - on iOS, offer **Share only** for reports and backups
     - if sharing files isn't supported, explain in plain words, and suggest opening Bkodyssey in Safari to download
   - **No pull-to-refresh** in standalone mode, so data must refresh on focus and after every change (already the case; verify it).
   - **Phone and WhatsApp links** must open the Phone and WhatsApp apps from standalone mode.
6. **Stay signed in:** the session survives closing the app, restarting the phone, and a week away.
   - Supabase refreshes the token, so check `persistSession` and `autoRefreshToken`.
   - **The home-screen app has its own storage, separate from Safari, so the owner signs in once inside it.** Put this in the owner steps.

## Part 3: States pass (every screen)

For **Home, Clients, Client, Project, New project, Reminders, Reports, Settings and Sign in**, make each state deliberate:
- **Loading:** skeletons shaped like the content, with no layout jump when data arrives.
- **Empty:** compact (§6.11), with one clear action.
- **Error:** inline, in plain words, with Retry.
- **App-level error:** a crash shows a calm page with "Reload", never a blank screen.
- **Not found:** a project or client that no longer exists shows a friendly page with a link back.
- **Supabase paused or unreachable:** if requests fail at the network level (not 4xx), show "Can't reach the database. If it's been quiet for a week, it may be paused: open the Supabase dashboard and resume the project." This is for the free plan's pause (§8).
- **Signed-out session:** when a session expires, go to Sign in, then return to the page the owner was on.

Add the new states to `/dev/ui`.

## Part 4: Visual pass (dark mode, laptop, phone)

1. **Screenshot every screen** at 390, 768, 1280, 1440 and 1920 px, light and dark, plus each drawer, sheet, dialog and picker open. Fix anything that looks off:
   - cramped spacing, or orphaned single words in titles
   - controls that don't line up across cards
   - tables that scroll sideways on laptop
   - dark mode: hairlines that vanish, yellow that's too loud on large areas, shadows that turn muddy
2. **Accessibility basics**
   - Every icon-only button has a label.
   - The whole app works by keyboard on laptop: tab order, Esc closes overlays, focus returns to the button that opened them.
   - The focus ring is visible in both themes (§6.9).
   - `prefers-reduced-motion` turns off sheet and drawer motion.
   - Contrast script still 0 fails.
3. **Page titles:** "Clients · Bkodyssey", "Eid campaign · Bkodyssey", and so on.

## Part 5: Production readiness

1. **Node on Vercel.** Set `engines.node` to `"24.x"` so Vercel builds on Node 24 LTS, and confirm a clean build and tests with Node 24. Running Node 20 locally is the owner's choice; just report what you used.
2. **Upload list.** `.vercelignore` also excludes `docs/`, `assets/brand/` source files not used by the build, `scripts/` output folders and test files. **Show the exact list of files that will upload** (`npx vercel --prebuilt` isn't required; a dry listing is fine).
3. **Source maps** aren't published (`build.sourcemap: false`, or hidden and not uploaded).
4. **Bundle secret check.**
   - Search `dist/` for JWT-shaped strings. The only one allowed is the anon key, whose payload says `"role":"anon"`.
   - No `service_role`, no `.env` contents and no email addresses.
   - Report the result.
5. **Headers on a preview deploy.** Deploy a **preview** (`npx vercel`), then `curl -I` the preview URL and a deep link (`/clients/abc`). Report:
   - CSP (header and meta), `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`
   - HSTS (Vercel adds it)
   - `X-Robots-Tag` or the `noindex` meta, and `robots.txt`
   - the SPA rewrite serving the deep link
6. **Supabase settings for the live address** (owner steps; write them out exactly):
   - Authentication → URL Configuration → **Site URL** = the production URL, and add it under **Redirect URLs**.
   - Confirm sign-ups are still **disabled**.
   - Confirm **anonymous sign-ins** are off.

## Part 6: Production deploy (only after the owner says "deploy")

1. **Pre-deploy steps the owner does:**
   - `npx vercel login`, then `npx vercel link`
   - set the two `VITE_` variables for Production
2. **You run `npx vercel --prod`.**
3. **Then re-run Part 5.5 on the production URL**, plus the signed-out probes:
   - every table, view and RPC returns 42501
   - Storage listing is empty
4. **Record** the production URL, the deployment id and the build time in the report.
5. **Rollback note:** how to promote the previous deployment from the Vercel dashboard (§8).

**Hosting decision:** PLAN §10 item 1 (Vercel Hobby is for non-commercial use) is still open. **Don't move hosts yourself.** Deploy to Vercel as planned unless the owner says otherwise.

## Part 7: Tests and checks

- **Unit tests:** initials, amount scaling, file-name breaking, the standalone-mode export choice (Share only / message), the update prompt's "don't reload while dirty" logic.
- **`verify.mjs`** at all five widths, light and dark, including:
  - every state in Part 3
  - offline mode (block the network after load)
  - the update toast
  - safe-area padding with emulated insets
  - no input smaller than 16 px
  - no Supabase response in the service worker's cache
- **Everything from earlier stages still passes.** Also the contrast script, the grep check and `npm audit --omit=dev`.

## Owner steps (put in the report, copy-paste ready)
1. Supabase URL settings (Part 5.6).
2. Vercel login, link and env vars (Part 6.1), then tell the builder "deploy".
3. **On each iPhone:**
   - open the production URL in **Safari**, then Share → **Add to Home Screen**
   - open Bkodyssey from the home screen and sign in once
   - check the safe areas, the tab bar and a sheet
   - Call and WhatsApp a real client
   - create and share a report
   - turn on Airplane mode and open the app (it shows the offline bar)
4. **On the laptop:** open the production URL, and check the same screens at full width.
5. **A week later:** open the app; you should still be signed in.

## Stop and report
Write `docs/STAGE-5-REPORT.md` with:
1. The Part 1 items, with proof.
2. Files changed.
3. Deviations, and why.
4. Owner steps.
5. **Results:**
   - build (chunk sizes, main chunk), `npm test`, `verify.mjs`, the contrast script, the grep check and `npm audit`
   - the bundle secret check
   - the `curl -I` output for preview (and production, if deployed)
   - the upload file list
6. Screenshots in `docs/screenshots/stage-5/`:
   - every screen at five widths, light and dark
   - every state from Part 3
   - the update toast
   - the offline bar
   - standalone mode with safe areas (emulated)
7. Open questions, and anything you couldn't test (a real iPhone, a real week away).
