# CLAUDE.md

Guidance for AI assistants (and humans) working in this repository.

## What this is

**Dummkopf** is a mobile-first study app. A student photographs handwritten or
printed lecture notes, the app sends the images to Claude, and gets back a
structured German summary that can be organized into subjects and projects and
exported as a PDF. The entire UI is in **German** — keep all user-facing strings
German.

Two parts:

- **Frontend** — a React 19 single-page app built with Vite (`src/`).
- **Backend** — one Vercel serverless function (`api/summarize.js`) that proxies
  requests to the Anthropic API so the API key never reaches the browser.

There is no database and no user accounts. All state (projects, scans,
summaries) lives in the browser via `localStorage`.

## Commands

```bash
npm install       # install dependencies
npm run dev       # Vite dev server (frontend only — see caveat below)
npm run build     # production build to dist/
npm run preview   # serve the production build locally
npm run lint      # ESLint over the whole repo
```

There is **no test suite** and no test runner configured. "Verifying" a change
means `npm run lint` plus a manual check that `npm run build` succeeds.

### Dev server caveat — the `/api` function

`npm run dev` serves only the frontend. The `/api/summarize` endpoint is a
Vercel serverless function and is **not** served by Vite, so scanning/
summarizing will fail against a plain `vite` dev server (the fetch to
`/api/summarize` 404s). To exercise the full flow locally, run through the
Vercel CLI (`vercel dev`), which serves both the static build and the function,
with `ANTHROPIC_API_KEY` set (see Environment below).

## Architecture & data flow

The scan → summary pipeline is the core of the app:

1. **`src/utils/compressImage.js`** — converts each uploaded file to JPEG
   (HEIC/HEIF are transcoded via `heic2any`), downscales to max **800px** on the
   long edge, and re-encodes at quality **0.5**. Returns
   `{ data, mediaType, preview, name }` where `data` is raw base64 (no data-URL
   prefix). Aggressive compression is deliberate — it keeps the request under
   the serverless body-size limit.
2. **`src/api/claude.js`** — `summarizeImages(base64Images, subject)` POSTs the
   images + subject name to `/api/summarize` and returns the summary string.
   This is the **only** thing the frontend calls; it never talks to Anthropic
   directly.
3. **`api/summarize.js`** — the serverless function. Validates input, builds the
   Anthropic `messages.create` request (images + a German prompt), and returns
   `{ summary }`. The API key is read from `process.env.ANTHROPIC_API_KEY`.

State management (all in **`src/App.jsx`**):

- `useLocalStorage('dummkopf-projects', [])` holds the entire app state — an
  array of **projects**.
- A **project** = `{ id, name, subject, createdAt, updatedAt, scans[] }`.
- A **scan** = `{ id, summary, pageCount, scannedAt }`. One scan = one call to
  Claude, possibly covering multiple pages/images.
- `App` owns the four mutators — `createProject`, `addScan`, `deleteProject`,
  `deleteScan` — and passes them down as props. There is no external state
  library and no context; **props drilling is the convention**, keep it that
  way.
- IDs are `Date.now().toString()`. Timestamps are ISO strings.

### Routes (`src/App.jsx`)

| Path | Page | Purpose |
|------|------|---------|
| `/` | `Home` | Grid of the 9 subjects |
| `/subject/:id` | `Subject` | Projects within a subject; create/delete projects |
| `/project/:id` | `Project` | A project's scans; add scans, delete, export PDF |
| `/scan` | `Scan` | Standalone scan flow (pick subject → project → upload) |
| `/settings` | `Settings` | Static info page |

Navigation is a fixed bottom nav (Home / Scan / Settings) plus in-page back
links and FABs.

### Subjects (`src/subjects.js`)

The 9 subjects are a hardcoded list (`SUBJECTS`), each with
`{ id, name, icon, color }`. `getSubject(id)` looks one up. Subject `color` is
threaded into components as the `--accent` CSS custom property for theming cards,
chips, and FABs. To add or change a subject, edit this file only.

## Conventions

- **Language:** JavaScript + JSX, ES modules (`"type": "module"`). No
  TypeScript. `@types/*` packages are present only for editor IntelliSense.
- **React:** function components with hooks only. React 19, `StrictMode` on.
  Follow the existing file layout: one default-exported component per file under
  `src/pages/`, small reusable logic under `src/hooks/` and `src/utils/`.
- **Styling:** plain CSS. Global/reset in `src/index.css`, all component styles
  in a single `src/App.css` using semantic class names (e.g. `subject-card`,
  `entry-card`, `modal-overlay`). There is **no** CSS framework, CSS modules, or
  styled-components — add new styles to `App.css` and reuse existing class
  patterns.
- **Icons:** inline SVG written directly in JSX (no icon library).
- **Markdown:** Claude returns lightweight Markdown. It is rendered two ways,
  both hand-rolled — do not add a Markdown library:
  - on screen by `renderMarkdown()` in `src/pages/Project.jsx`;
  - into PDF by `handleExportPdf()` in the same file (via `jspdf`).
  Both support only `#`/`##`/`###` headings, `-`/`*` bullets, `---` dividers,
  and paragraphs. If you extend the summary format, update **both** renderers.
- **Lint rule of note:** `no-unused-vars` ignores identifiers matching
  `^[A-Z_]` (see `eslint.config.js`). `dist/` is ignored.
- **Error handling:** user-facing errors are German strings surfaced via local
  `error` state and rendered as `.error-message`. Keep that pattern.

## Environment & secrets

- `ANTHROPIC_API_KEY` — required by `api/summarize.js`, server-side only. Never
  expose it to the client or read it in `src/`. `.env.example` documents it;
  real values go in `.env` (git-ignored) locally, or Vercel project env vars in
  deployment.
- Deployment target is **Vercel** (`vercel.json`): Vite framework, build to
  `dist/`, and the `api/summarize.js` function is configured with
  `maxDuration: 60` and `memory: 1024`. The function also declares a
  `4.5mb` body-size limit — respect it when changing image handling.

## The Anthropic call (`api/summarize.js`)

- Model: `claude-sonnet-4-20250514`, `max_tokens: 4096`.
- Message content = the image blocks followed by a single German text prompt
  instructing Claude to summarize the notes for the given `subject` with
  headings and bullet points.
- The summary is read from `message.content[0].text`.

If you change the model or prompt, keep the response a single text block (the
frontend and both Markdown renderers assume plain Markdown text), and keep the
prompt in German.

## Git workflow

- Commit with clear, descriptive messages.
- Do **not** open a pull request unless explicitly asked.
- Feature work happens on a dedicated branch, not directly on `main`.

## Gotchas

- `localStorage` is the single source of truth — clearing browser storage wipes
  all projects. There is no backup or sync.
- The frontend module `src/api/claude.js` does **not** use `@anthropic-ai/sdk`;
  only the serverless function does. The SDK is a runtime dependency purely for
  the function.
- Image compression settings (800px / quality 0.5) and the serverless 4.5mb
  limit are coupled. Loosening compression can push large multi-page scans over
  the limit and cause failures.
