# AGENTS.md

Guide for AI coding agents (Claude Code, Codex, Cursor, Copilot…) working in this repository.
Humans should start with [README.md](README.md) (Polish). This file is the agent entry point.

## What this is

**Czarka** — a tea-brewing journal. Users sign in with Google, keep a shelf of teas, brew them with a
step-by-step timer (multiple infusions), rate each brew 1–10 and replay past brews.

- `backend/` — Django 5.2 + Django REST Framework, SQLite, session auth.
- `frontend/` — React 19 + Vite 8, plain CSS, no UI framework, no state library.
- `tests/` — **all** tests live here (`backend/`, `frontend/`, `e2e/`), never next to source code.

Deeper docs:

| File | Read it when… |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | you need the big picture: data model, auth flow, brew flow, request path |
| [docs/conventions.md](docs/conventions.md) | you write or change code (style, i18n, CSS, adding a field end to end) |
| [docs/testing.md](docs/testing.md) | you write or fix tests |
| [docs/decisions.md](docs/decisions.md) | you are tempted to change a fundamental choice — check why it was made |
| [docs/roadmap.md](docs/roadmap.md) | you pick up a new feature |

## Commands

Run everything from the repository root.

```bash
make install            # .venv (Python) + npm install for frontend and tests/e2e
make dev                # backend + frontend, NO sign-in (DEV_NO_LOGIN=1) → localhost:5173
make backend            # Django on 127.0.0.1:8000, DEV_LOGIN_ENABLED=1
make frontend           # Vite on localhost:5173, proxies /api to :8000
make test               # backend + frontend tests (must stay green)
make test-backend       # .venv/bin/pytest
make test-frontend      # npm --prefix frontend test
make test-e2e           # Playwright; starts its own servers on :8001 / :5174
npm --prefix frontend run build   # production build, must succeed
docker compose up --build -d      # full stack on :8080 (needs .env, see .env.example)
```

Single tests:

```bash
.venv/bin/pytest tests/backend/test_sessions_api.py -k infusions
npm --prefix frontend test -- brew            # filter by file name
npm --prefix frontend test -- -t "replays"    # filter by test name
```

## Environment gotchas

- **Use `.venv/bin/python`** (Python 3.13). The system `python3` on the dev machine is 3.8 and cannot run Django 5.2.
- **Playwright cannot install Chromium on Ubuntu 20.04.** Use the system Chrome: `PW_CHANNEL=chrome make test-e2e`.
- **Never `pkill -f <pattern>`** to stop dev servers: the pattern matches your own shell command line and kills it.
  Find the PID (`ps aux | grep runserver`) and `kill <pid>`.
- Disk space on the dev machine has run out before. Check `df -h /` before large installs or Docker builds,
  and never delete user data to free space without asking.
- `backend/data/` (SQLite), `tests/e2e/.data/`, `node_modules/`, `.env` are git-ignored. Do not commit them.

## Hard rules

1. **Scope every query to the signed-in user.** Querysets filter by `owner=request.user`; related choices
   (e.g. the `tea` field of a session) are limited to the user's own rows. Another user's object must give **404**, not 403.
   Every new endpoint needs an isolation test.
2. **Both languages, always.** Every user-visible string goes through `t("key")` and exists in
   `frontend/src/i18n/pl.js` **and** `en.js`. A test enforces identical keys and that every literal `t("…")` key exists.
3. **Keep backend and frontend enums in sync.** Tea kinds, methods, vessels, flavour tags and the 1–10 rating range
   are defined in `backend/brewing/models.py` and mirrored in `frontend/src/lib/constants.js`.
   Changing one side means changing the other, the dictionaries, and adding a migration.
4. **Tests go in `tests/`**, and every behaviour change comes with tests. `make test` and the frontend build must pass
   before you call work done. Run `make test-e2e` when you touch the brew flow, auth, routing or the API contract.
5. **Do not weaken auth.** Login/logout views are `csrf_protect`ed; Google tokens are verified server-side
   (`accounts/google.py`). The developer shortcuts — `DEV_LOGIN_ENABLED` (e-mail-only login) and `DEV_NO_LOGIN`
   (everyone auto-signed-in as one local account) — must stay opt-in and never default to on.
6. **No new heavy dependencies** (UI kits, CSS frameworks, state libraries, date libraries) without the user's approval.
7. **Commits:** short imperative subject, body explaining what and why. **Do not add `Co-Authored-By` or any AI
   attribution trailers** — commits are authored by the repository owner. Commit/push only when asked.

## Factory agents (GitHub Actions)

The agents of [software-factory-poc](https://github.com/binary-bulls-org/software-factory-poc) take an issue from an idea
to a reviewed pull request; people approve each step with a label (workflows in `.github/workflows/on_*.yml`):

1. An issue opened with the form gets the `spec` label: the spec planner talks it through in the comments and, when it is
   complete, writes `## Final spec` into the issue description.
2. The implementation planner then posts `## Implementation plan` (or questions, with the `needs-info` label).
3. A maintainer adds `implementation-ready`: the test writer writes tests in `tests/` on the branch `agent/issue-<n>`, the
   developer implements the issue on that branch, and the reviewer reviews the draft pull request.

- The agents have no GitHub access and the repository's `.git` is read-only for them: they only change files. The workflow
  commits and pushes their changes (as `github-actions[bot]`) and opens the pull request; that is the "asked" of rule 7.
  It publishes the test writer's changes only when they are all in `tests/`.
- In the agent container `python3` may be missing: create the venv with `uv venv .venv --python 3.13` and
  `uv pip install --python .venv/bin/python -r backend/requirements-dev.txt`, then `npm --prefix frontend ci`.
  Use `ci`, not `install`: `npm install` rewrites `frontend/package-lock.json`, and the workflow refuses to
  publish a change outside `tests/` (test writer) or one that touches files unrelated to the issue.
  Skip `make test-e2e` there (no browser).

## Definition of done

- [ ] Behaviour works in both PL and EN, light and dark theme, and at 390 px width.
- [ ] `make test` green, `npm --prefix frontend run build` succeeds.
- [ ] New/changed API behaviour covered in `tests/backend/`, UI behaviour in `tests/frontend/`.
- [ ] Migrations created and committed for model changes (`.venv/bin/python backend/manage.py makemigrations`).
- [ ] README / docs updated if commands, env vars, endpoints or architecture changed.

## Where things are

```
backend/config/settings.py      env-driven settings (see README "Zmienne środowiskowe")
backend/accounts/               custom User (google_sub, avatar_url), Google + dev login views,
                                middleware.py: DEV_NO_LOGIN auto sign-in
backend/brewing/models.py       Tea, BrewSession, Infusion, enums, FLAVOR_TAGS
backend/brewing/serializers.py  nested infusions (replaced wholesale on write), validation
backend/brewing/views.py        ModelViewSets, owner scoping, query filters
frontend/src/api/client.js      fetch wrapper: CSRF header, ApiError.fieldErrors, `api.*` endpoints
frontend/src/pages/BrewPage.jsx the 3-step brew flow (setup → steep → taste), draft persistence
frontend/src/lib/timer.js       pure timer reducer (timestamps, testable)
frontend/src/lib/presets.js     suggested parameters per kind × method, replay plan, next-steep suggestion
frontend/src/i18n/              pl.js / en.js dictionaries + provider with plural rules
frontend/src/styles/app.css     the whole design system (tokens on :root, dark theme override)
tests/frontend/utils.jsx        mockApi(), renderPage(), fixtures — use them in new tests
```
