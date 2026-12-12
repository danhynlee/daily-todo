# Daily Focus

Plan a few goals a day, write down what you actually did like a git commit, and see it all on a calendar.

I built this to keep my interview prep focused. Each day I pick a few topics, such as LeetCode, system design or something new to learn, and put them in priority order. When I finish one, I write a short commit message about what I did. Over time each topic builds up its own log, so I can see exactly what I've covered.

**Live app:** https://danhynlee.github.io/daily-todo/

![Today view](docs/today-desktop-light.png)

## Features

- **Today**: add goals by name and put them in priority order. Topics you've used before are one click away. Mark a goal done by writing what you did; the first line is the summary, like a git subject line.
- **Calendar**: a month view with a dot for each goal, filled when it was done and in that topic's color. Shows your current streak and commits this month. Pick any day to see what you did, or log work you forgot to record.
- **Log**: each topic's history, drawn like `git log --graph`, newest first and grouped by month. You can rename a topic, recolor it or archive it.
- **Accounts, optional**: sign in with email and password (or an email link, or Google once it's set up) to sync across devices. Without an account, everything stays in your browser's localStorage; on first sign-in you can move it into the account. Export and import a JSON backup from the footer either way.
- Light and dark themes, full keyboard support, reduced-motion support, and layouts down to phone width.

| Calendar                                     | Log (dark)                        | Mobile                                 |
| -------------------------------------------- | --------------------------------- | -------------------------------------- |
| ![Calendar](docs/calendar-desktop-light.png) | ![Log](docs/log-desktop-dark.png) | ![Mobile](docs/today-mobile-light.png) |

## Tech

- React 19, TypeScript (strict), Vite
- CSS Modules with design tokens; Inter Tight and JetBrains Mono are self-hosted with Fontsource
- Supabase (Postgres, Auth, row-level security), with migrations and pgTAP tests in `supabase/`
- Vitest and Testing Library
- ESLint and Prettier
- GitHub Actions for CI and the GitHub Pages deploy

No router or state library is used. Routing is hash-based, so it works on GitHub Pages as is. State lives in one pure reducer. There's no server of its own: the static site talks to Supabase directly, and the database's row-level security decides what each user can read and write.

```
src/
├─ domain/     # types, the pure reducer, selectors, validation (no React)
├─ lib/        # dates, storage adapter, backups, routing
├─ sync/       # state ↔ rows, diffing, the write queue, the Supabase adapter
├─ state/      # React context: auth, useReducer and saving
├─ features/   # today/, calendar/, log/
└─ components/ # shared UI
```

### Design notes

- **All changes go through the pure reducer** (`src/domain/reducer.ts`). Actions carry their own ids and timestamps, which keeps the reducer deterministic and easy to unit test.
- **Storage sits behind an interface** (`StorageAdapter` in `src/lib/storage.ts`). Saved data has a schema version and goes through `migrate()` when loaded. If saved data can't be read, the app keeps a copy instead of overwriting it.
- **Accounts save changes, not snapshots.** After each action, `diffState` (`src/sync/changes.ts`) compares the old and new state and produces row upserts and deletes. A queue (`src/sync/syncQueue.ts`) batches them, keeps only the last write to each row, and sends them to one `apply_changes` database function that applies the batch in a single transaction. The UI updates right away; failed sends retry with backoff and when the browser comes back online. If the server refuses a batch, the app reloads the account so the screen matches what was saved.
- **Dates are local calendar days** (`YYYY-MM-DD`), not UTC timestamps, so a late-night session counts toward the right day. The tests run in a timezone with daylight saving time to cover DST transitions.

## Getting started

Requires Node 22+.

```bash
npm install
npm run dev        # http://localhost:5173/daily-todo/
```

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Start the dev server            |
| `npm test`          | Run the test suite              |
| `npm run lint`      | Lint with ESLint                |
| `npm run typecheck` | Type-check with `tsc`           |
| `npm run build`     | Type-check and build to `dist/` |
| `npm run format`    | Format with Prettier            |

## Accounts (Supabase)

Without Supabase settings the app runs in guest mode only, and sign-in is hidden. That's how the tests and CI build run.

### Locally

Needs Docker running.

```bash
npx supabase start          # Postgres, Auth and a mail catcher; applies supabase/migrations
cp .env.example .env.local  # then paste in the API URL and anon key that `start` printed
npm run dev
```

Sign-in emails go to the local mail catcher at http://localhost:54324. Run the database tests (row-level security, `apply_changes`) with `npx supabase test db`.

### Hosted

1. Create a project at [supabase.com](https://supabase.com). Then link it and apply the schema: `npx supabase link --project-ref <ref>` and `npx supabase db push --remote` (`--remote` targets the linked project; without it the CLI uses the local Docker database).
2. **Authentication → URL Configuration**: set the Site URL to the Pages URL (e.g. `https://<user>.github.io/daily-todo/`), and add it and `http://localhost:5173/daily-todo/` to the redirect URLs.
3. **Authentication → Sign In / Providers → Google**: create an OAuth client in Google Cloud (Web application, with the Supabase callback URL shown there as an authorized redirect URI), then paste its client ID and secret into Supabase. Optional: the Google button stays hidden until the `AUTH_GOOGLE` repository variable is `true` (`VITE_AUTH_GOOGLE=true` locally).
4. In GitHub, under **Settings → Secrets and variables → Actions → Variables**, add `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The deploy workflow builds them in.

The migrations grant table access to signed-in users explicitly. The local stack does this for new tables on its own and hosted projects may not, so a migration that only works locally usually means a missing `grant`.

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to GitHub Pages. To turn this on for a fork, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

If the repository isn't named `daily-todo`, change `base` in `vite.config.ts` to match.

## Roadmap

- Live updates between open devices (Supabase Realtime); today, other devices' changes show up when you return to the tab
- Account deletion from the app
- Drag-and-drop reordering
- Search across all log entries
- Weekly review summary

## Built with Claude Code

This project was planned and built with [Claude Code](https://claude.com/claude-code), from the first plan and design system through the tests, CI and deploy.

## License

[MIT](LICENSE)
