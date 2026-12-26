# DailyDevotion

Daily Devotion is a dashboard for structured bible reading, with sections for:
- Daily psalms and readings
- Notes
- Audio bible books from youtube embeds
- And more...

All with persistent local browser storage for chapters, video and notes so you can pick up where you left off.
Currently, it uses a [free Bible API](https://bible-api.com/) to fetch chapters for passages.

## Deployment
The `gh-pages` branch is the branch served for the live site at https://deev123.github.io/DailyDevotion/.
- Contains only **browser-ready static files**

## Legacy Site
Before migrating to react, the site was written in vanilla HTML + JS + CSS.
- located in `legacy/` on the `main` branch

## React App
Currently in progress... React will be used going forwards for cleaner UI and development.
- Located in `react-app/` on the `main` branch
- Built with React + TypeScript + Vite

## Testing the React app

Use Node.js 24. From the repository root, run `npm --prefix react/react-app ci` once
to install dependencies, then run `npm --prefix react/react-app test`.

From `react/react-app`, use `npm test` for the full suite, `npm run test:watch`
while editing, or `node --test tests/settings/reset.test.mjs` for one file.
Rerun the full suite after changes to modules bundled by esbuild, which watch
mode may miss.

Add regression tests anywhere under `react/react-app/tests/` using the
`*.test.mjs` suffix and Node's built-in test runner. Reproduce the bug with
a failing assertion before fixing it. Use in-memory data for storage tests
so they never touch real notes or reading progress.

### Browser tests

From `react/react-app`, run `npm run test:browser` with Google Chrome installed.
Playwright starts Vite on localhost port 4173 and runs each workflow on desktop
and an emulated Pixel 5. Each test gets a fresh browser context, so the reset
test only deletes its own sample data. External requests are blocked.

- Run one case visibly with `npm run test:browser -- --headed --project=mobile -g "reset"`.
- Without Chrome, run `npx playwright install chromium` once, then
  `PLAYWRIGHT_CHANNEL=chromium npm run test:browser` in Bash.
- On failure, check the screenshot in `test-results/` or use the
  `npx playwright show-trace` command printed by Playwright.

Add browser tests under `tests/browser/` with the `.spec.ts` suffix.
The Node suite (`npm test`) runs separately.

### Storage migration tests

Run these from `react/react-app`. Both commands use synthetic profiles.

- `npm run test:storage` tests the key inventory, migrations, per-field writes, layout loading and reset.
- `npm run test:browser -- storage.spec.ts` opens an old profile in Chrome, edits and reloads it, and exercises recovery after a simulated storage failure on desktop and mobile.

See [the storage guide](react/react-app/src/storage/README.md) for the upgrade procedure and how to add keys.
