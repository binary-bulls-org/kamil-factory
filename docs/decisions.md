# Decisions

Short architecture decision records. Before reversing one, discuss it with the repository owner.

## 1. Django + DRF backend, React + Vite frontend (separate apps)

Chosen by the owner. The SPA talks to a JSON API; Django templates are not used except for the admin.

## 2. Same-origin deployment, session cookies, no tokens in JavaScript

Vite (dev) and nginx (Docker) proxy `/api` so the browser sees one origin. This gives HttpOnly session cookies and
Django's CSRF protection without CORS or storing JWTs in `localStorage`.
*Consequence:* always call the API with relative `/api/...` URLs; keep `Host` forwarded by proxies.

## 3. Google Identity Services ID token, verified on the server

The frontend gets a signed ID token from Google's button (popup mode) and posts it to the backend, which verifies it with
`google-auth`. No OAuth redirect flow, no client secret, no `django-allauth`.
The client ID is served by `/api/auth/config/` so the frontend build is environment-independent.

## 4. Developer login behind a flag

`DEV_LOGIN_ENABLED` enables passwordless e-mail login for local work and e2e tests (several test accounts possible).
`DEV_NO_LOGIN` goes further for people without a Google Client ID: no login screen at all, everyone is one local account —
implemented as a middleware that creates a normal session, so the rest of the stack is unchanged.
Both are off by default and documented as unsafe for public deployments.

## 5. SQLite

Per-user personal data at small scale; zero-ops, one file in a Docker volume. Switching to PostgreSQL only needs `DATABASES`
in settings (models use no SQLite-specific features; `flavor_tags` is a `JSONField`, supported by both).

## 6. Infusions are replaced wholesale on write

Sessions carry a short ordered list (≤ 30) of infusions. Replacing the list on create/update keeps the API and the frontend
editor simple and positions always contiguous. A PATCH without `infusions` leaves them untouched.

## 7. Timer as a pure reducer over timestamps, persisted with the draft

Counting ticks drifts and dies on reload. Storing `startedAt` + `accumulated` makes elapsed time exact, testable without a
DOM, and restorable from `localStorage` after a refresh.

## 8. Brew draft in localStorage, not the database

An in-progress brew is device-local and transient; it only becomes a `BrewSession` when the user saves.
This keeps the database free of half-finished rows and works offline-ish during a brew.

## 9. Own i18n instead of a library

Two languages and a few hundred strings: a ~70-line provider with `Intl.PluralRules` covers interpolation and Polish plurals.
A test guarantees both dictionaries stay in sync.

## 10. Plain CSS with tokens, no UI kit

The retro East-Asian look (washi, sumi, hanko seal) is custom anyway. One stylesheet with CSS custom properties gives light
and dark themes cheaply and keeps the bundle small.

## 11. Rating scale 1–10

Chosen by the owner. Applies to the overall rating, per-infusion ratings and the six profile dimensions; all nullable.

## 12. All tests under `tests/`

Requested by the owner for a clearly separated test area. Frontend tests resolve packages through a small Vite plugin;
e2e is a separate npm package.
