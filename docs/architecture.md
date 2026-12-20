# Architecture

## Overview

```
                 ┌──────────────────────── browser ────────────────────────┐
                 │ React SPA (Vite build)                                   │
                 │  I18nProvider → AuthProvider → Router → pages            │
                 │  localStorage: brew draft, language, theme, sound        │
                 └───────────────┬──────────────────────────────────────────┘
                                 │ same origin: /api/*  (session cookie + X-CSRFToken)
         dev: Vite proxy :5173 ──┤── docker: nginx :8080 (serves dist/, proxies /api, /admin, /django-static)
                                 ▼
                 ┌──────────────────────────────────────────────────────────┐
                 │ Django + DRF (runserver in dev, gunicorn in Docker)      │
                 │  accounts/  auth endpoints, custom User                  │
                 │  brewing/   Tea, BrewSession, Infusion viewsets          │
                 └───────────────┬──────────────────────────────────────────┘
                                 ▼
                         SQLite (DJANGO_DATA_DIR/db.sqlite3)
```

The frontend and the API are always served from **one origin** (Vite proxy locally, nginx in Docker).
That is why there is no CORS configuration and why plain Django session cookies work.

## Backend

### Apps

| App | Responsibility |
| --- | --- |
| `config` | Settings (all environment-driven), root URLs, WSGI. |
| `accounts` | `User(AbstractUser)` with `google_sub` (unique, nullable) and `avatar_url`. Google ID-token verification (`google.py`), user lookup/linking (`services.py`), auth views. |
| `brewing` | Domain model and REST API for teas and brewing sessions. |

### Data model

```
User 1───* Tea 1───* BrewSession 1───* Infusion
  (owner)            (owner, tea)        (session, position)
```

- **Tea** — `name, kind, origin, vendor, harvest_year, notes, archived`. Deleting a tea cascades to its sessions.
- **BrewSession** — parameters (`method, vessel, leaf_grams, water_ml, water_temp_c, water_note, brewed_at`),
  tasting (`rating` and six profile dimensions, each 1–10 or null), `flavor_tags` (JSON list of known keys), `notes`.
  `ratio` (g per 100 ml) is a computed property.
- **Infusion** — `position` (1-based, unique per session), `seconds`, optional `rating` and `note`.
- Both `Tea` and `BrewSession` carry `owner` (via the abstract `OwnedModel`) so every list can be scoped with one filter.

Enums are `TextChoices` in `brewing/models.py`: `TeaKind`, `BrewMethod`, `Vessel`, plus the `FLAVOR_TAGS` tuple.
The frontend mirrors them in `frontend/src/lib/constants.js`.

### API conventions

- DRF `ModelViewSet`s registered on a `DefaultRouter` under `/api/`; trailing slashes required.
- Default permission is `IsAuthenticated`; default authentication is `SessionAuthentication` (enforces CSRF for signed-in users).
- `get_queryset()` always starts from `Model.objects.filter(owner=request.user)`; `perform_create()` sets `owner`.
  Foreign objects therefore 404.
- `TeaViewSet` annotates `session_count`, `average_rating`, `last_brewed_at`. List filters: `kind`, `search`, `archived` (`false` default, `true`, `all`).
- `BrewSessionViewSet` prefetches infusions. Filters: `tea`, `min_rating`, `search` (tea name, case-insensitive substring) (invalid integers → 400).
- **Nested infusions:** `BrewSessionSerializer` accepts `infusions: [{seconds, rating?, note?}]`. On create and on any
  update that includes `infusions`, the list is **replaced wholesale** and positions are renumbered 1..n.
  A PATCH without `infusions` leaves them untouched.
- Validation errors are DRF's standard `{field: [messages]}`; the frontend maps them with `ApiError.fieldErrors`.

### Authentication flow

```
GET  /api/auth/config/      → {google_client_id, dev_login_enabled, no_login, user|null}; sets csrftoken cookie
     (frontend renders Google button with the client id from here — no build-time config)
Google Identity Services popup → ID token (JWT "credential")
POST /api/auth/google/ {credential}   (X-CSRFToken header)
     → accounts.google.verify_credential: signature, aud == GOOGLE_CLIENT_ID, issuer, email_verified
     → accounts.services.user_from_google: find by google_sub, else link by e-mail, else create
     → django.contrib.auth.login() → session cookie
POST /api/auth/logout/      → session flushed; frontend re-fetches config for a fresh CSRF cookie
```

`POST /api/auth/dev-login/ {email, name?}` logs in by e-mail only; it returns 404 unless `DEV_LOGIN_ENABLED=1`.
It exists for local work without a Google client and for the e2e suite.

**No-login mode** (`DEV_NO_LOGIN=1`, used by `make dev`): `accounts.middleware.DevNoLoginMiddleware` signs every anonymous
request (except `/admin/`) in as one local account (`DEV_NO_LOGIN_EMAIL`, default `developer@localhost`) with a real Django
session, so CSRF and owner scoping behave exactly as in production. When the flag is off, the middleware raises
`MiddlewareNotUsed` and Django drops it at startup. `/api/auth/config/` reports `no_login: true`; the frontend then never
shows the login page, hides "Sign out" and shows a "Developer mode" badge.

## Frontend

### Composition

```
main.jsx
└─ BrowserRouter
   └─ I18nProvider          language state, t(), plural rules, <html lang>
      └─ AuthProvider       loads /auth/config, exposes user + signIn/signOut
         └─ App             loading / error / signed-out (LoginPage) / routes inside Layout
```

Routes (`App.jsx`): `/` home, `/brew`, `/teas`, `/teas/new`, `/teas/:id`, `/teas/:id/edit`, `/sessions`,
`/sessions/new`, `/sessions/:id`, `/sessions/:id/edit`, `*` not found.

Data fetching is deliberately simple: `useAsync(loader, deps)` per page, `api.*` from `api/client.js`. No global cache.

### The brew flow (`pages/BrewPage.jsx`)

The core feature. One **draft** object holds everything and is mirrored to `localStorage["czarka.brewDraft"]`
on every change, so a reload (even mid-steep) resumes exactly where the user was.

```js
draft = {
  step: "setup" | "steep" | "taste",
  started: boolean,                 // steep/taste tabs reachable only after "Start brewing"
  setup: { tea, teaName, method, vessel, leaf_grams, water_ml, water_temp_c, water_note },
  plan: [seconds, ...],             // suggested steep times (preset or replayed session)
  customized: boolean,              // user edited numbers → stop overwriting them with presets
  replayOf: { id, brewed_at, rating } | null,
  infusions: [{ seconds, rating, note }],
  timer: { status, target, startedAt, accumulated, logged? },
  tasting: { rating, aroma, body, sweetness, bitterness, astringency, aftertaste, flavor_tags, notes },
}
```

Where a draft comes from, in priority order: `?from=<sessionId>` (replay) → `?tea=<id>` (fresh, preset for that tea)
→ saved draft → fresh draft (pre-selecting the tea if the shelf has exactly one). Query params are then removed from the URL.

**Timer** (`lib/timer.js`) is a pure reducer over wall-clock timestamps:
`idle → running ⇄ paused → finished`, actions `start | pause | tick | stop | adjust | reset`.
Because it stores `startedAt`/`accumulated` rather than counting ticks, it is exact under tab throttling and survives reloads.
`SteepStep` ticks every 200 ms while running. When the status becomes `finished` and `timer.logged` is not set,
an effect appends the infusion (actual seconds), marks `logged`, and plays the gong if it ran to the end.
"Next infusion" resets the timer to `suggestedSeconds(plan, infusions.length)` — the plan, extended past its end
by the last step (min 5 s).

**Presets** (`lib/presets.js`) — `presetFor(kind, method)` returns vessel, volume, temperature, grams and a steep plan.
Changing tea or method re-applies presets until the user edits a number (`customized`). "Restore suggested" resets that.

Saving posts `sessionPayload(...)` (`lib/session.js`), clears the draft, and navigates to the new session.

### i18n

- `i18n/pl.js` and `i18n/en.js` are nested plain objects with identical keys.
- `t("a.b.c", {vars})` interpolates `{name}`; an object value with `one/few/many/other` is a plural chosen by
  `Intl.PluralRules` from `vars.count` (Polish needs `few` and `many`).
- Missing key → English fallback → the key itself. Language persists in `localStorage["czarka.language"]`;
  the default comes from `navigator.language`.
- Enum values are stored as keys and translated in the UI (`kinds.*`, `methods.*`, `vessels.*`, `dimensions.*`, `tags.*`).

### Styling and theme

- One stylesheet, `styles/app.css`, BEM-ish class names (`block__element`, `block--modifier`, state classes `is-*`).
- Design tokens on `:root` (paper, ink, seal/vermilion, matcha, per-kind colours, fonts); dark theme overrides them under
  `:root[data-theme="dark"]`. The theme lives in a tiny external store (`lib/theme.js`) applied before first render.
- Fonts: Cormorant Garamond (display), Noto Sans (UI), Shippori Mincho (CJK ornaments). Numerals forced to lining figures.
- CJK characters are decorative (`aria-hidden`); every meaning is also available as text for screen readers.

## Deployment (Docker)

- `backend/Dockerfile`: python:3.13-slim, `collectstatic` at build time, non-root user, `migrate` then gunicorn on start.
  Data in the `czarka-data` volume mounted at `/data`.
- `frontend/Dockerfile`: Node build → nginx. `nginx.conf` serves the SPA (`try_files … /index.html`), proxies
  `/api`, `/admin`, `/django-static` to `backend:8000` keeping the `Host` header (needed for Django's CSRF origin check),
  and sets `Cross-Origin-Opener-Policy: same-origin-allow-popups` for the Google popup.
- Django static files are served by WhiteNoise under `/django-static/` so they never clash with Vite's `/assets/`.
