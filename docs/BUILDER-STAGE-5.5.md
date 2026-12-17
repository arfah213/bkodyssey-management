You are the builder for **Bkodyssey**. This prompt covers **stage 5.5: Android support**. It was added after stage 5 was sent.

**Finish stage 5 and write its report first.** Start this once stage 5 is done, and build on top of it. If stage 5 already went live, the next production deploy again waits for the owner to say "deploy".

## Read first
- `docs/PLAN.md`, updated for this stage:
  - **§1:** devices
  - **§6.7:** Back button, keyboard, 360 px
  - **§6.11:** review widths
  - **§9:** stage 5.5
- `docs/BUILDER-STAGE-5.md`. All its hard rules still apply.

If anything conflicts with PLAN.md, stop and ask.

## Hard rules (unchanged)
1. **No git.**
2. **Never** use the service-role key.
3. **Ask before deleting** anything you didn't create.
4. **Don't edit `docs/PLAN.md`.**
5. **Studio Paper (§6) and the layout rules (§6.11) apply.**
6. **Never skip custom UI.**
7. **No Supabase calls in components.**
8. **Don't loosen the CSP.**
9. **No database changes.**
10. **Don't rebuild the backup banner.**
11. **No new features** beyond what's below.

---

## Part 1: The Back button (the main job)

**Android's Back button or back swipe must work like it does in a native app.**

1. **Overlays close first.** With a drawer, sheet, dialog, date picker, menu or select list open, Back closes **the top one only** and stays on the page.
   - Do this with browser history: opening an overlay pushes a history entry, and Back pops it.
   - Closing an overlay any other way (X, Cancel, Esc, tapping outside, saving) **removes its history entry**. So the next Back goes to the previous page, never to a ghost entry.
   - Nested overlays (a date picker inside a drawer) close one at a time.
2. **Unsaved changes are protected.** Pressing Back on a drawer or sheet with unsaved changes shows the app's own **"Discard changes?"** dialog: **Keep editing** or **Discard**. Use the existing confirm dialog. If one already exists for Cancel, reuse that logic.
3. **Pages work as normal.**
   - Back from a project goes to the client or list it came from, with the scroll position kept.
   - **On Home in the installed app, Back leaves the app as Android expects. Don't trap it.**
4. **Also correct in a normal browser tab and on the laptop**, where the browser's Back button behaves the same way. iPhone isn't affected, but must still pass all stage 5 checks.
5. **Full-page forms** (New project) with unsaved changes ask before leaving, both on Back and on in-app links. Use the app's dialog, not the browser's "Leave site?" prompt.

## Part 2: Keyboard, width and touch

1. **The on-screen keyboard** never covers a focused field or the sheet's or drawer's **Save** button.
   - Add `interactive-widget=resizes-content` to the viewport meta, and use `visualViewport` where needed.
   - Test with a tall form and the last field focused.
2. **360 px width** (common Android phones): nothing scrolls sideways. Check:
   - the Today card and amounts
   - the tables, which become cards on phone
   - chips, the range control and date pickers
   - toasts and the tab bar
   - long client names
3. **Android system font size.** With the phone's font size set to the largest, layouts still hold: text wraps, nothing overlaps, and the tab bar labels may drop to icons with labels kept for screen readers. Test at 130% text scaling.
4. **Touch details**
   - no blue tap flash (`-webkit-tap-highlight-color: transparent`), with the app's own pressed state instead
   - no accidental text selection on buttons and rows
   - pull-to-refresh in a Chrome tab doesn't break open sheets (`overscroll-behavior: contain` on scrollable overlays)

## Part 3: Sharing and downloading on Android

1. **Check sharing per file.** Chrome on Android can share PDFs, but **not Excel files**.
   - Call `navigator.canShare({ files: [theActualFile] })` with the **real file**, every time.
   - Show **Share** only when it returns true.
   - **Download is always offered on Android**, including in the installed app.
   - Stage 5's "Share only in standalone" rule is **iOS only**. Detect iOS properly, including iPads that report themselves as a Mac.
2. **Downloads** on Android show the normal download notification. The file name stays `Bkodyssey-Report-….xlsx` / `.pdf` / `Bkodyssey-Backup-….xlsx`.
3. **Call and WhatsApp links** open the Phone and WhatsApp apps from the installed app, in Chrome and in Samsung Internet.

## Part 4: Installing

1. **Manifest additions**
   - `id: "/"`
   - `theme_color` for the Android status bar
   - the maskable icon checked on a circle and a squircle mask (the safe zone is the middle 80%)
   - `orientation` left unset, so rotation works
   - shortcuts (long-press the icon): **New project** (`/projects/new`), **Reminders** (`/reminders`)
2. **A new "Install app" row in Settings**, next to the backup section. It's the only new UI in this stage.

   | Device / browser | What the row does |
   |---|---|
   | Android Chrome, Samsung Internet, laptop Chrome or Edge | "Install Bkodyssey". Runs the saved `beforeinstallprompt` event. |
   | iPhone or iPad | Shows the 3 steps: Safari → Share → Add to Home Screen |
   | Already installed (`display-mode: standalone`) | Shows "Installed" |
   | Nothing available | The row is hidden |

   Put it on `/dev/ui` in all four states, both themes.
3. **Theme color.** The status bar (and the navigation bar where Android allows it) follows light and dark.

## Part 5: Tests and checks

- **Unit tests:**
  - the overlay history stack: open, close by each method, nested, Back with unsaved changes
  - per-file `canShare` choice
  - iOS detection, including iPad-as-Mac
  - the install-row state
- **`verify.mjs`:**
  - **Add 360 px** to the widths, light and dark, with Android emulation: Pixel-sized viewport, mobile Chrome user agent and touch.
  - Every Part 1 case, driven with `page.goBack()`, including that a Cancel-then-Back goes to the previous page.
  - The keyboard case, with the viewport shrunk while a field is focused.
  - 130% text scaling at 360 px.
  - Excel on Android shows Download and no Share; PDF shows both.
- **Everything from earlier stages still passes**, including the iPhone checks from stage 5. Also the contrast script, the grep check and `npm audit --omit=dev`.

## Owner steps (in the report, copy-paste ready)

**On an Android phone:**
1. Open the site in **Chrome**, then ⋮ → **Install app**, or Settings → Install app.
2. Open Bkodyssey from the home screen and sign in once.
3. Open a drawer, type something, and press **Back**: you should see "Discard changes?". Press Back with nothing typed: the drawer closes and you stay on the page.
4. Long-press the icon and check the New project and Reminders shortcuts.
5. Create a PDF report and Share it to WhatsApp. Create an Excel report and Download it.
6. Call and WhatsApp a real client.
7. If you have a Samsung phone, repeat steps 1–3 in Samsung Internet.

## Stop and report
Write `docs/STAGE-5.5-REPORT.md` with:
1. Files changed.
2. Deviations, and why.
3. Owner steps.
4. Results: build (main chunk growth), `npm test`, `verify.mjs`, the contrast script, the grep check, `npm audit`.
5. Screenshots in `docs/screenshots/stage-5.5/`:
   - Home, Clients, Project, Reminders and Reports at **360 px**, light and dark
   - the "Discard changes?" dialog
   - the Settings install row in each state
   - a drawer with the keyboard open (emulated)
6. Anything you couldn't test (a real Android phone, Samsung Internet).
