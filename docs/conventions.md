# Conventions

## General

- Code, identifiers, comments and commit messages in **English**. User-facing text in **Polish and English** via i18n.
  The README is in Polish.
- Prefer small, readable functions over abstractions. Put pure logic in `frontend/src/lib/` (easy to unit-test) and keep
  components thin.
- Comments explain *why*, not *what*. Keep the existing short docstrings on modules and non-obvious functions.

## Python / Django

- Python 3.12+ syntax (`list[str]`, `X | None`). Formatting follows Black-style defaults (line length ~110), imports grouped
  stdlib / third-party / local.
- Settings come only from environment variables through `env_bool` / `env_list` in `config/settings.py`.
  New settings: give a safe default for local dev, document in README's env table and `.env.example`.
- Business rules belong in models (validators), serializers (validation, nested writes) or `services.py` — not in views.
- Views are DRF viewsets/APIViews. Scope querysets by owner (see AGENTS.md rule 1). Return 404 for foreign objects.
- Model change ⇒ `makemigrations` and commit the migration. Never edit an applied migration.
- Ratings and profile dimensions use `RATING_VALIDATORS` (1–10, nullable).

## JavaScript / React

- Function components and hooks only. No class components, no global state library; lift state or use context.
- Import app modules through the `@/` alias (`@/lib/timer`). Relative imports only within the same folder.
- Every user-visible string: `const { t } = useI18n(); t("section.key")`. Use literal keys where possible — the i18n test
  scans `t("…")` literals. For dynamic keys (`t(\`kinds.${kind}\`)`) make sure the whole family exists in both dictionaries.
- API calls only through `api.*` in `api/client.js`. Surface server validation with `error.fieldErrors`.
- Forms: `<Field label error hint optional>` wraps a control and wires `id`, `aria-invalid`, `aria-describedby`.
  Use `noValidate` on forms and validate on submit (client mirror of the API rules + server errors).
- Accessibility: real `<button>`s, `role="radiogroup"`/`radio` for pickers, `aria-label` on icon buttons, decorative
  glyphs `aria-hidden`. Tests query by role/label, so accessible names are part of the contract.
- Persist only per-device conveniences in `localStorage` through `lib/storage.js` (never throws). Keys are `czarka.*`.
  If you change the shape of the brew draft, keep loading old drafts working (or ignore incompatible ones safely).

## CSS

- Single file `frontend/src/styles/app.css`. Use the tokens (`var(--ink)`, `var(--seal)`, `var(--line)`, …); never
  hard-code colours in components. Any new token needs a dark-theme value too.
- Class naming: `block`, `block__element`, `block--modifier`, state `is-selected` / `is-on` / `is-current`.
- Mobile breakpoints: 720 px and 860 px. Check 390 px width — nothing may overflow horizontally.
- Design language: washi paper background, sumi ink text, vermilion hanko seal for ratings and primary actions,
  matcha for progress. Restraint over ornament: thin lines, generous spacing, one accent per view.

## Adding a field end to end (checklist)

Example: a `water_source` choice on `BrewSession`.

1. `backend/brewing/models.py` — field (+ choices / validators). `makemigrations`.
2. `backend/brewing/serializers.py` — add to `fields` (and validation if needed).
3. `tests/backend/` — create/update/validation tests.
4. `frontend/src/lib/constants.js` — mirror choices if it is an enum.
5. `frontend/src/i18n/pl.js` + `en.js` — labels (and choice labels).
6. Form component (`BrewParams.jsx` or `TastingFields.jsx`), payload (`lib/session.js` → `sessionPayload`,
   `splitSession`, `validateParams`), display (`SessionPage.jsx`, maybe `SessionRow.jsx`).
7. `tests/frontend/` — payload test, form test, page display test.
8. Update `docs/architecture.md` (data model) and README's API example if relevant.

## Adding a page

1. Component in `frontend/src/pages/`, route in `App.jsx` (inside `<Route element={<Layout />}>`).
2. Nav link in `components/Layout.jsx` if it is top-level; strings in both dictionaries.
3. Handle loading (`<Loading/>`), error (`<ErrorState/>`), empty (`<EmptyState/>`) and 404 states.
4. Page test in `tests/frontend/pages/` using `renderPage` + `mockApi`.
