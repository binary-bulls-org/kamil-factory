# Testing

All tests live under `tests/`, split by level. Source folders contain no tests.

| Level | Location | Stack | Run |
| --- | --- | --- | --- |
| Backend | `tests/backend/` | pytest, pytest-django, DRF `APIClient` | `make test-backend` |
| Frontend | `tests/frontend/` | Vitest 5, jsdom, Testing Library, user-event | `make test-frontend` |
| End-to-end | `tests/e2e/specs/` | Playwright | `make test-e2e` (`PW_CHANNEL=chrome` on Ubuntu 20.04) |

Expectations: `make test` is green before any commit; new behaviour comes with tests at the lowest level that can
prove it, plus a page-level test for UI flows. Run e2e when touching auth, routing, the brew flow or the API contract.

## Backend

- Config: `pytest.ini` at the repo root (`pythonpath = backend`, `DJANGO_SETTINGS_MODULE = config.settings`).
  pytest-django gives each test an in-memory SQLite database.
- Fixtures (`tests/backend/conftest.py`): `user`, `other_user`, `client` (**an authenticated `APIClient`** — it shadows
  pytest-django's `client`), `other_client`, `anon_client`, `make_tea(**kw)`, `tea`, `make_session(infusions=(…), **kw)`.
- `force_authenticate` skips CSRF. To test CSRF, use `APIClient(enforce_csrf_checks=True)` and fetch
  `/api/auth/config/` first to get the cookie (see `test_auth.py`).
- Google is never called: patch `accounts.views.verify_credential` (view tests) or
  `accounts.google.id_token.verify_oauth2_token` (verification tests).
- No-login mode tests (`test_no_login.py`) set `settings.DEV_NO_LOGIN = True` **before** creating the client — the
  middleware is wired when a client's handler loads middleware, so flipping the flag later has no effect.
- Every endpoint needs an **isolation test**: another user's object → 404 and unchanged.
- Coverage: `.venv/bin/pytest --cov=backend` (currently ~96%).

## Frontend

- Config lives in `frontend/vite.config.js` (`test` section): `dir`/`include` point at `../tests/frontend`,
  `setupFiles: tests/frontend/setup.js`, `environment: jsdom`, `globals: true`.
- **Why tests can import packages from outside `frontend/`:** the `resolveTestDependencies` Vite plugin re-resolves bare
  imports coming from `tests/frontend/**` as if they were imported from `frontend/src`. Do not add a `package.json` or
  `node_modules` under `tests/frontend`.
- `setup.js` adds jest-dom matchers, cleans up DOM/mocks/localStorage/cookies after each test, stubs `matchMedia`.

### Helpers (`tests/frontend/utils.jsx`)

- `mockApi(routes)` replaces `fetch` with a router and returns the array of recorded calls
  (`{method, url, path, body, headers}`). Keys are `"METHOD /api/path/"`, optionally with the query string for an exact match.
  Values: a body (200), `{status, body}`, or `(call) => …`. Unknown routes return 404. `GET /api/auth/config/` defaults to a
  signed-in `USER`.
- `renderPage(ui, {route, path, language, withAuth})` renders inside `MemoryRouter` + `I18nProvider` (+ `AuthProvider`)
  and a `data-testid="location"` probe to assert navigation.
- Fixtures: `USER`, `TEAS` (green id 1, oolong id 2), `makeSession(overrides)`.

### Practices and pitfalls

- Query by role and accessible name (`getByRole("button", { name: "Save" })`). Tests default to English (`language: "en"`);
  add a Polish assertion where wording matters.
- Rating pickers appear several times on a page (overall + per infusion). Scope with
  `within(screen.getByRole("radiogroup", { name: "Overall rating" }))` — in Playwright add `exact: true`.
- Labels of optional fields include "· optional"; match them with a regex: `getByLabelText(/^Notes/)`.
- State written by effects (e.g. the infusion logged when the timer finishes) appears one render later — use
  `findBy…`/`waitFor`, not `getBy…`.
- Timer tests use **real timers** with 1-second steeps (replay a session whose infusion is 1 s, or "Pour off now").
  Fake timers interfere with Testing Library's async utilities here.
- `i18n.test.js` fails if PL/EN keys differ or a literal `t("…")` key is missing — add strings to both dictionaries.

## End-to-end

- `tests/e2e/` is its own npm package (Playwright must resolve from its own `node_modules`).
- `playwright.config.js` starts two servers: `start-backend.sh` (fresh SQLite in `tests/e2e/.data`, dev login on,
  port 8001) and Vite (port 5174, proxying to 8001). Override with `E2E_BACKEND_PORT` / `E2E_FRONTEND_PORT`.
- Specs sign in through the developer login with a unique e-mail per test (`specs/helpers.js`), so tests are independent.
- `PW_CHANNEL=chrome` uses the installed Google Chrome instead of Playwright's Chromium.
- Failures leave traces and screenshots in `tests/e2e/test-results/` (git-ignored):
  `cd tests/e2e && npx playwright show-trace <trace.zip>`.
