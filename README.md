# Daily Focus

Plan a few goals a day, write down what you actually did like a git commit, and see it all on a calendar.

I built this to keep my interview prep focused. Each day I pick a few topics, such as LeetCode, system design or something new to learn, and put them in priority order. When I finish one, I write a short commit message about what I did. Over time each topic builds up its own log, so I can see exactly what I've covered.

**Live app:** https://&lt;your-username&gt;.github.io/daily-todo/

![Today view](docs/today-desktop-light.png)

## Features

- **Today**: add goals by name and put them in priority order. Topics you've used before are one click away. Mark a goal done by writing what you did; the first line is the summary, like a git subject line.
- **Calendar**: a month view with a dot for each goal, filled when it was done and in that topic's color. Shows your current streak and commits this month. Pick any day to see what you did, or log work you forgot to record.
- **Log**: each topic's history, drawn like `git log --graph`, newest first and grouped by month. You can rename a topic, recolor it or archive it.
- **Private by default**: everything stays in your browser's localStorage. Export and import a JSON backup from the footer.
- Light and dark themes, full keyboard support, reduced-motion support, and layouts down to phone width.

| Calendar                                     | Log (dark)                        | Mobile                                 |
| -------------------------------------------- | --------------------------------- | -------------------------------------- |
| ![Calendar](docs/calendar-desktop-light.png) | ![Log](docs/log-desktop-dark.png) | ![Mobile](docs/today-mobile-light.png) |

## Tech

- React 19, TypeScript (strict), Vite
- CSS Modules with design tokens; Inter Tight and JetBrains Mono are self-hosted with Fontsource
- Vitest and Testing Library
- ESLint and Prettier
- GitHub Actions for CI and the GitHub Pages deploy

No router or state library is used. Routing is hash-based, so it works on GitHub Pages as is. State lives in one pure reducer.

```
src/
├─ domain/     # types, the pure reducer, selectors, validation (no React)
├─ lib/        # dates, storage adapter, backups, routing
├─ state/      # React context: useReducer and saving
├─ features/   # today/, calendar/, log/
└─ components/ # shared UI
```

### Design notes

- **All changes go through the pure reducer** (`src/domain/reducer.ts`). Actions carry their own ids and timestamps, which keeps the reducer deterministic and easy to unit test.
- **Storage sits behind an interface** (`StorageAdapter` in `src/lib/storage.ts`). Saved data has a schema version and goes through `migrate()` when loaded. If saved data can't be read, the app keeps a copy instead of overwriting it.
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

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to GitHub Pages. To turn this on for a fork, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

If the repository isn't named `daily-todo`, change `base` in `vite.config.ts` to match.

## Roadmap

- Sync across devices (a second `StorageAdapter`, e.g. Supabase)
- Drag-and-drop reordering
- Search across all log entries
- Weekly review summary

## Built with Claude Code

This project was planned and built with [Claude Code](https://claude.com/claude-code), from the first plan and design system through the tests, CI and deploy.

## License

[MIT](LICENSE)
