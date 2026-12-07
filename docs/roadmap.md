# Roadmap

The MVP (shelf, brew flow with timer, ratings, journal, replay, PL/EN, Docker, tests) is done.
The owner postponed the features below. Confirm scope with the owner before starting one.

## Best brew per tea

Show on the tea page the highest-rated session's parameters and steep times, with "Brew like this" (reuse `/brew?from=<id>`).
- Backend: add `best_session_id` (or a nested summary) to `TeaSerializer`, e.g. via a subquery ordered by `-rating, -brewed_at`.
- Frontend: a card on `TeaPage.jsx`; tests for ties and teas without rated sessions.

## Saved recipes

Let users save a session's parameters + plan under a name and start a brew from it.
- New `Recipe` model (owner, tea nullable, method, vessel, leaf_grams, water_ml, water_temp_c, steeps JSON), owner-scoped viewset.
- Brew page: recipe picker that fills `setup` and `plan` (`customized: true`).

## Statistics

Flavour-profile radar per tea, rating vs temperature / steep time, sessions per month, favourite kinds.
- Backend: an aggregate endpoint (`/api/stats/`) to avoid shipping all sessions.
- Frontend: charts with a small library (needs owner approval — see AGENTS.md rule 6) or hand-made SVG matching the design.

## Compare two sessions

Side-by-side view of parameters, infusions and profile; select two rows in the journal.

## Export

CSV and JSON download of the user's teas and sessions (`/api/export/?format=csv`), owner-scoped, with a test that another
user's data is never included.

## Nice to have

- PWA / offline: cache the shell so the timer works without network; queue the save.
- Vibration / notification when a steep ends (Notification API, permission on first start).
- Tea photos (needs media storage decision).
- PostgreSQL option in `docker-compose.yml`.
