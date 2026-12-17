You are the builder for **Bkodyssey**, a private client-management web app for a production house. An architect reviews your work against the spec after every stage.

## Read first
`D:\Client-Management-IOS\docs\PLAN.md` is the source of truth: stack, data model, security, screens, brand, hosting. Read all of it before writing code. If something in this prompt seems to conflict with PLAN.md, stop and ask; don't guess.

## Hard rules
1. **No git.** Do not run `git init`, make commits, or connect GitHub/GitLab until the owner explicitly says so.
2. **Only build stage 1** (below). Do not start stage 2 screens or features.
3. **Never put the Supabase service-role key** anywhere: code, `.env`, Vercel settings or chat. The frontend uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. **Since there's no version history, ask before deleting or overwriting** anything you didn't create in this stage, including files in `assets/brand/` and `docs/`.
5. **Don't edit `docs/PLAN.md`.** If you think it's wrong, say so in your report.
6. Use current stable versions of the libraries in PLAN.md section 2. The machine has Node 20.19 and npm 10.8 on Windows.
7. **Design:** the theme is decided. Follow PLAN.md section 6 ("Studio Paper") exactly: tokens, typography, shape and signature elements. If something isn't covered there, keep it consistent with that section and list it in your report.
8. **Never skip custom UI.** Every control must be a custom component styled with our tokens: dropdowns, comboboxes, date pickers, checkboxes, switches, file upload, dialogs, sheets, menus, toasts and the rest of the set in PLAN.md section 6.9.
   - No native `<select>`, no `<input type="date">`, no default checkboxes, no visible file inputs.
   - No `alert()`, `confirm()` or `prompt()`, and no default focus outlines.
   - "I'll use the native one for now" is not acceptable at any stage. If a component is hard, build it with Radix and say in your report how long it took. Don't drop it.

## Stage 1: Foundation

### 1. Scaffold
- Vite + React + TypeScript project in `D:\Client-Management-IOS`. Keep the existing `docs/` and `assets/`.
- Set up the libraries from PLAN.md section 2: React Router, TanStack Query, react-hook-form, zod, date-fns, Tailwind, Radix primitives as needed, Lucide icons and Vitest. Lazy-loaded report libraries can wait until stage 4.
- Create `.env.example` (no real values), and `.vercelignore` covering `.env*` and `.vercel/`.
- Folder structure as in PLAN.md section 7.

### 2. Database (`supabase/migrations/`)
Write SQL migrations for everything in PLAN.md section 4:
- the enums and all tables (`clients`, `packages`, `projects`, `scripts`, `payments`, `revisions`, `app_settings`)
- `owner_id default auth.uid()` on every table, plus `updated_at` triggers
- the `project_overview` view with `security_invoker = true`
- indexes, including the trigram index (enable `pg_trgm`)
- **RLS enabled on every table**, with select/insert/update/delete policies for `authenticated` where `owner_id = auth.uid()`, and nothing for `anon`
- a private Storage bucket `scripts` with policies limiting objects to the path prefix `<auth.uid()>/…`

Also produce **one combined file**, `supabase/setup.sql`, that the owner can paste into the Supabase SQL Editor and run once. Make it safe to run on an empty project.

Then generate `src/lib/database.types.ts`. If you can't run `supabase gen types` without credentials, hand-write the types to match the SQL exactly and say so in your report.

### 3. Theme
- Implement every token in PLAN.md section 6.1 as CSS variables (light on `:root`, dark on `[data-theme="dark"]`), exposed through Tailwind. Components must use tokens only, never raw hex.
- Archivo variable font (self-hosted), with a `display` style (125% width, weight 500) and a `text` style, per section 6.2. Tabular numbers for all figures.
- **Build the full component set from PLAN.md section 6.9 now, in stage 1,** in `src/components/ui/`, styled per sections 6.3–6.4. Every interactive component needs all its states (default, hover, pressed, focus, disabled, error, loading) in light and dark.
- Build the dev-only **`/dev/ui`** page showing every component in every state, light and dark side by side. Exclude it from production builds. Stages 2–5 must use only these components. If a screen needs a new one, add it to `src/components/ui/` and `/dev/ui` first.
- Check every token text/background pair against WCAG AA, and list the contrast ratios in your report.
- A theme switcher (System / Light / Dark), saved in local storage and applied before first paint, so there's no flash.
- Redraw the "BK" mark as a clean SVG, matching `assets/brand/bkodyssey-logo-square.jpg`: yellow `#FCD50F` mark on ink `#020712`. Generate the favicon, `apple-touch-icon` (180), and PWA icons (192, 512, maskable 512) from it.

### 4. Auth
- Supabase client in `src/lib/supabase.ts`.
- Sign-in page per PLAN.md: logo, tagline "Maximizing your digital reach", email, password. No sign-up or forgot-password links.
- An auth gate: signed-out users see only `/sign-in`, and signed-in users who visit `/sign-in` go to `/`.
- Sign out in Settings.

### 5. App shell
- Responsive layout:
  - **Phone:** bottom tab bar (Home, Clients, Reminders, Reports, Settings), using iPhone safe areas.
  - **Laptop (≥ 1024 px):** left sidebar.
- Routes from PLAN.md section 5, each a placeholder page with a proper title and empty state, except Settings, which has the theme switcher and Sign out.
- `index.html`:
  - `noindex` meta
  - iOS web-app meta tags (`apple-mobile-web-app-capable`, status-bar style, title)
  - viewport with `viewport-fit=cover`
- `public/robots.txt` that disallows all.
- PWA manifest via `vite-plugin-pwa`, caching the app shell only.

### 6. Deploy config
- `vercel.json` with:
  - the SPA rewrite to `/index.html`
  - headers: `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, and a Content-Security-Policy that allows self plus the Supabase project origin (built from the env var at deploy, or documented if it has to be hard-coded)
- `npm run build` must pass with no TypeScript errors.
- **Don't deploy yourself.** Write the exact commands the owner runs in your report: `npx vercel login`, `npx vercel link`, how to set the env vars, `npx vercel` for a preview.

### 7. Tests
- Vitest is set up and `npm test` runs.
- Write unit tests for `src/lib/format.ts`:
  - **Rs formatting:** `125000` → `Rs 125,000`; non-zero decimals are shown.
  - **Pakistan phone normalization:** `0319 1234567` and `+92 319 1234567` both become `923191234567` for `wa.me`.

## What the owner does (put these steps in your report, in order)
1. Create a free Supabase project.
2. Run `supabase/setup.sql` in the SQL Editor.
3. Create the one user under Authentication → Users.
4. **Turn off sign-ups.**
5. Set the Site URL to the Vercel address.
6. Copy the URL and anon key into `.env.local`.
7. Run `npm install` and `npm run dev`.

## Stop and report
When stage 1 is done, **stop**, and report back with:
1. What you built: files and folders.
2. Any deviation from PLAN.md, and why.
3. The owner's setup steps (Supabase + Vercel), copy-paste ready.
4. **RLS proof:**
   - The exact `curl` or REST calls the owner can run with the anon key and no session against each table. Each must return `[]` or a permission error.
   - The SQL to confirm RLS is enabled on every table (`select relname, relrowsecurity from pg_class …`).
5. Output of `npm run build` and `npm test`.
6. Screenshots of:
   - sign-in (light + dark)
   - the shell at phone width (390 px) and laptop width (1280 px)
   - **`/dev/ui` in full, light and dark**
7. A checklist of every component in PLAN.md section 6.9, each marked built, with the file it lives in. A component that isn't on `/dev/ui` counts as not built.
8. Open questions.
