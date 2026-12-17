# Stage 5.5 report: Android support

Built and tested together with stages 5 and 6, at the owner's request. **Not tested on a real Android phone or in Samsung Internet**; everything below uses desktop Chrome emulating a phone.

## 1. Files changed

- **Back button:** `lib/overlay-history.ts`, `lib/overlays.ts` (with tests); every overlay component; `App.tsx`; `components/forms/unsaved.tsx`; `AppShell.tsx` (scroll position).
- **Keyboard, width, text, touch:** `lib/keyboard.ts`, `index.html`, `index.css`, the sheet, drawer and dialog components, `nav.tsx`.
- **Sharing:** `lib/standalone.ts`.
- **Installing:** `lib/install.ts`, `components/ui/install-panel.tsx` (on `/dev/ui`, four states), `routes/settings.tsx`, `vite.config.ts` (manifest `id`, two shortcuts).
- **Checks:** `scripts/verify-stage55.mjs`, `lib/stage55.test.ts`.

## 2. Deviations and choices to check

1. **Back** works through a small history controller of our own that the router never sees. A Back press does what Cancel does, on the top overlay only, so "Discard changes?" is the same logic as before. Its button now reads **Keep editing**.
2. **Back on Home:** nothing is trapped. But after visiting other tabs and returning to Home, Back retraces those pages before leaving, as any browser does. If you want Back on Home to always leave the app, that is a small change.
3. **Shortcuts** (and any app start on an inner page) get Home underneath, so Back goes Home and unsaved typing is protected.
4. **Scroll position** is now restored on Back.
5. At 130% text the tab labels stay (shortened if needed) instead of turning into icons; they fit at 360 px.
6. The maskable icon's mark is inside the middle 80% circle (tested); no change to the icons.
7. The "Install app" card sits after Backup in Settings.
8. Chrome can treat history entries added without a tap as skippable. It did not show up in emulation; please check step 3 below on a real phone.

## 3. Owner steps (on an Android phone)

1. Open the site in **Chrome** → ⋮ → **Install app** (or Settings → Install app).
2. Open Bkodyssey from the home screen and sign in once.
3. Open a drawer, type something and press **Back**: you should see "Discard changes?". Press Back with nothing typed: the drawer closes and you stay on the page.
4. Long-press the icon and try the **New project** and **Reminders** shortcuts.
5. Create a PDF report and Share it to WhatsApp. Create an Excel report and Download it.
6. Call and WhatsApp a real client.
7. On a Samsung phone, repeat steps 1–3 in Samsung Internet.

## 4. Results

| Check | Result |
|---|---|
| Main chunk | 9.77 kB gzip (+0.8 kB over stage 5) |
| `npm test` | 304 / 304 |
| `verify.mjs` | 4848 / 4848, including 360 px as an Android phone: every Back case with `page.goBack()`, keyboard (shrunk viewport), 130% text, Excel without Share and PDF with it, the four install states |
| Contrast, grep, `npm audit` | 0 fails; clean; the same 8 findings as stage 5 |

## 5. Screenshots

`docs/screenshots/stage-5.5/`: Home, Clients, Project, Reminders and Reports at 360 px; the "Discard changes?" dialog; the install row in each state; a sheet with the keyboard open (emulated); 130% text.

## 6. Not tested

A real Android phone, Samsung Internet, a real on-screen keyboard, the system font-size setting (emulated by enlarging text), the real install prompt, share sheet and download notification.
