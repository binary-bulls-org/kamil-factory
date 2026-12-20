# Dziennik Herbat

**Dziennik parzenia herbaty.** Zapisujesz parametry każdego parzenia, odmierzasz kolejne zaparzenia timerem z gongiem,
oceniasz je w skali 1–10 i jednym kliknięciem odtwarzasz parzenia, które smakowały najlepiej.

Interfejs po polsku i angielsku, jasny i ciemny motyw, logowanie kontem Google, osobne dane dla każdego użytkownika.

---

## Spis treści

1. [Funkcje](#funkcje)
1. [Najszybciej: tryb deweloperski bez logowania](#najszybciej-tryb-deweloperski-bez-logowania)
2. [Struktura repozytorium](#struktura-repozytorium)
3. [Szybki start — Docker](#szybki-start--docker)
4. [Uruchomienie lokalne (bez Dockera)](#uruchomienie-lokalne-bez-dockera)
5. [Konfiguracja logowania Google](#konfiguracja-logowania-google)
6. [Testy](#testy)
7. [Zmienne środowiskowe](#zmienne-środowiskowe)
8. [API](#api)

---

## Najszybciej: tryb deweloperski bez logowania

Nie masz jeszcze skonfigurowanego logowania Google? Uruchom aplikację **bez żadnego logowania**:

```bash
make install   # tylko za pierwszym razem
make dev       # backend + frontend w jednym terminalu, Ctrl+C zatrzymuje oba
```

Otwórz **http://localhost:5173**, a aplikacja od razu otworzy się na lokalnym koncie deweloperskim
(`developer@localhost`). W nagłówku widać znaczek „Tryb deweloperski”. Dane zostają w `backend/data/db.sqlite3`.

W Dockerze ustaw w `.env` `DEV_NO_LOGIN=1` i uruchom `docker compose up --build -d`.

> Tryb włącza zmienna `DEV_NO_LOGIN=1`: każdy, kto otworzy stronę, jest automatycznie zalogowany na to samo konto.
> **Tylko do pracy na własnym komputerze, nigdy na publicznym serwerze.**

## Funkcje

| Obszar | Co potrafi |
| --- | --- |
| **Półka** | Herbaty z rodzajem (zielona, biała, żółta, oolong, czerwona, ciemna/pu-erh, ziołowa), pochodzeniem, sprzedawcą, rokiem zbioru i notatkami. Wyszukiwanie, filtr po rodzaju, archiwum. Na karcie: liczba parzeń i średnia ocena. |
| **Parzenie (3 kroki)** | **Przygotowanie** — wybór herbaty i metody (gongfu, zachodnia, kyusu, w szklance, cold brew); naczynie, gramatura, woda i temperatura uzupełniają się z zaleceń dla danego rodzaju herbaty, proporcja liczy się sama. **Parzenie** — okrągły timer z gongiem, korekta ±5 s przed startem, pauza, „odlej teraz”, spacja = start/pauza, szybka ocena każdego zaparzenia. **Ocena** — ocena ogólna 1–10, profil smaku (aromat, ciało, słodycz, goryczka, cierpkość, posmak), nuty smakowe, notatki. |
| **Odtwarzanie** | Przy każdym wpisie w dzienniku: „Odtwórz to parzenie” — te same parametry i te same czasy zaparzeń w timerze. |
| **Odporność** | Trwające parzenie (łącznie z działającym timerem) przetrwa odświeżenie strony. |
| **Dziennik** | Wszystkie parzenia pogrupowane po miesiącach, filtry po herbacie i ocenie, szczegóły, edycja, usuwanie, ręczne dodawanie wpisów. |
| **Konta** | Logowanie Google (weryfikacja tokenu po stronie serwera), sesja w ciasteczku, ochrona CSRF. Użytkownik widzi wyłącznie swoje dane. |

## Struktura repozytorium

```
kamil-factory/
├── backend/                Django 5.2 + Django REST Framework (API, SQLite)
│   ├── config/             ustawienia, główne URL-e, WSGI
│   ├── accounts/           model użytkownika, logowanie Google / deweloperskie
│   ├── brewing/            herbaty, sesje parzenia, zaparzenia (modele, API)
│   ├── requirements.txt    zależności produkcyjne
│   ├── requirements-dev.txt  + narzędzia testowe
│   └── Dockerfile
├── frontend/               React 19 + Vite
│   ├── src/
│   │   ├── api/            klient HTTP (sesja + CSRF)
│   │   ├── auth/           kontekst logowania, przycisk Google
│   │   ├── components/     komponenty wspólne (timer, pieczęć oceny, formularze…)
│   │   ├── i18n/           słowniki pl / en
│   │   ├── lib/            logika bez UI: timer, presety parzenia, formatowanie
│   │   ├── pages/          ekrany aplikacji
│   │   └── styles/         wygląd (washi, tusz sumi, cynobrowa pieczęć)
│   ├── nginx.conf          serwowanie buildu + proxy /api w Dockerze
│   └── Dockerfile
├── tests/                  ← wszystkie testy w jednym miejscu
│   ├── backend/            pytest + pytest-django
│   ├── frontend/           Vitest + Testing Library
│   └── e2e/                Playwright (prawdziwa przeglądarka, oba serwery)
├── docs/                   dokumentacja techniczna (architektura, konwencje, testy, decyzje, roadmapa)
├── AGENTS.md               instrukcje dla agentów AI (CLAUDE.md wskazuje na ten plik)
├── docker-compose.yml
├── Makefile                skróty do najczęstszych poleceń
├── pytest.ini
└── .env.example
```

## Szybki start — Docker

Wymagania: Docker z Docker Compose.

```bash
cp .env.example .env
# uzupełnij w .env: GOOGLE_CLIENT_ID i DJANGO_SECRET_KEY (patrz niżej)
docker compose up --build -d
```

Aplikacja działa pod **http://localhost:8080** (inny port: `CZARKA_PORT=9000 docker compose up -d`).
Baza SQLite jest zapisywana w wolumenie `czarka-data`, więc dane przetrwają restart kontenerów.

> Chcesz tylko obejrzeć aplikację, bez konfigurowania Google? Ustaw w `.env` `DEV_NO_LOGIN=1`
> (zero logowania, jedno lokalne konto) albo `DEV_LOGIN_ENABLED=1` (formularz „Logowanie deweloperskie”,
> gdzie podajesz sam e-mail, więc możesz mieć kilka kont testowych).
> **Nie włączaj żadnej z tych opcji na publicznym serwerze.**

Zatrzymanie: `docker compose down`. Usunięcie także danych: `docker compose down -v`.

Panel administracyjny Django: http://localhost:8080/admin/ (konto: `docker compose exec backend python manage.py createsuperuser`).

## Uruchomienie lokalne (bez Dockera)

Wymagania: **Python 3.12+** i **Node.js 20+**.

```bash
make install          # tworzy .venv, instaluje zależności Pythona i npm
```

Najprościej, **bez logowania**: `make dev` (patrz [wyżej](#najszybciej-tryb-deweloperski-bez-logowania)).

Albo w dwóch terminalach, z ekranem logowania:

```bash
make backend          # Django na http://127.0.0.1:8000 (logowanie deweloperskie włączone)
make frontend         # Vite na  http://localhost:5173  ← otwórz ten adres
```

Vite przekierowuje `/api` do Django, więc frontend i backend działają pod jednym adresem i ciasteczka sesji działają bez CORS.

Logowanie Google lokalnie: przed `make backend` wyeksportuj identyfikator klienta:

```bash
export GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
export DEV_LOGIN_ENABLED=0   # opcjonalnie: ukryj logowanie deweloperskie
make backend
```

<details>
<summary>To samo bez <code>make</code></summary>

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements-dev.txt
npm --prefix frontend install

cd backend
DEV_LOGIN_ENABLED=1 ../.venv/bin/python manage.py migrate
DEV_LOGIN_ENABLED=1 ../.venv/bin/python manage.py runserver 127.0.0.1:8000

# drugi terminal
cd frontend && npm run dev
```
</details>

## Konfiguracja logowania Google

1. Wejdź na [Google Cloud Console](https://console.cloud.google.com/) i utwórz (lub wybierz) projekt.
2. **APIs & Services → OAuth consent screen**: typ *External*, podaj nazwę aplikacji i e-mail kontaktowy.
   Dopóki aplikacja jest w trybie *Testing*, dodaj swoje konto w sekcji *Test users*.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, typ **Web application**.
4. W **Authorized JavaScript origins** dodaj adresy, z których otwierasz aplikację, np.:
   - `http://localhost:5173` (praca lokalna z Vite)
   - `http://localhost:8080` (Docker)
   - adres produkcyjny, np. `https://czarka.example.com`

   *Redirect URIs* nie są potrzebne, bo aplikacja używa Google Identity Services (okno popup + token ID).
   Google akceptuje `localhost`, ale nie `127.0.0.1`, więc otwieraj aplikację przez `localhost`.
5. Skopiuj **Client ID** do `GOOGLE_CLIENT_ID` (w `.env` dla Dockera albo jako zmienną środowiskową lokalnie).

Jak to działa: przycisk Google zwraca podpisany token ID, frontend wysyła go do `POST /api/auth/google/`,
a backend sprawdza podpis, odbiorcę (`aud` = Twój Client ID), wystawcę i potwierdzenie adresu e-mail.
Potem tworzy lub odnajduje konto i zakłada sesję Django.

## Testy

Wszystkie testy są w katalogu [`tests/`](tests/), podzielone na trzy poziomy:

| Poziom | Katalog | Narzędzia | Uruchomienie |
| --- | --- | --- | --- |
| Backend | `tests/backend/` | pytest, pytest-django | `make test-backend` lub `.venv/bin/pytest` |
| Frontend | `tests/frontend/` | Vitest, Testing Library, jsdom | `make test-frontend` lub `npm --prefix frontend test` |
| End-to-end | `tests/e2e/` | Playwright | `make test-e2e` lub `npm --prefix tests/e2e test` |

`make test` uruchamia testy backendu i frontendu.

**Backend** (84 testy, ~96% pokrycia): modele i walidacja, API herbat i sesji (CRUD, filtry,
zagnieżdżone zaparzenia), izolacja danych między użytkownikami, logowanie Google (z zamockowaną weryfikacją tokenu),
logowanie deweloperskie, CSRF, panel admina. Pokrycie: `.venv/bin/pytest --cov=backend`.

**Frontend** (113 testów): stan timera, presety parzenia, formatowanie, klient API, słowniki
(identyczne klucze pl/en, odmiana liczebników, każdy klucz użyty w kodzie istnieje), komponenty
oraz całe ekrany, łącznie z pełnym przebiegiem parzenia z działającym timerem.

**E2E**: Playwright sam uruchamia backend (na czystej bazie, z logowaniem deweloperskim) i frontend,
po czym w prawdziwej przeglądarce przechodzi przez logowanie, dodanie herbaty, parzenie z timerem,
odświeżenie strony w trakcie, zapis, dziennik, odtworzenie parzenia, izolację użytkowników i zmianę języka.

```bash
npm --prefix tests/e2e install
(cd tests/e2e && npx playwright install chromium)   # jednorazowo
make test-e2e
```

Jeśli Playwright nie obsługuje Twojego systemu (np. Ubuntu 20.04), użyj zainstalowanego Google Chrome:
`PW_CHANNEL=chrome make test-e2e`.

## Zmienne środowiskowe

| Zmienna | Domyślnie | Opis |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | *(puste)* | Client ID z Google Cloud Console. Bez niego przycisk Google się nie pokaże. |
| `DJANGO_SECRET_KEY` | klucz deweloperski | **Wymagany**, gdy `DJANGO_DEBUG=0`. |
| `DJANGO_DEBUG` | `1` (lokalnie), `0` (Docker) | Tryb debugowania Django. |
| `DEV_LOGIN_ENABLED` | `0` | Logowanie samym e-mailem, do pracy lokalnej i testów. |
| `DEV_NO_LOGIN` | `0` | Tryb bez logowania: każdy odwiedzający jest automatycznie zalogowany na lokalne konto deweloperskie. |
| `DEV_NO_LOGIN_EMAIL` | `developer@localhost` | E-mail konta używanego w trybie bez logowania. |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1,backend` | Dozwolone nazwy hostów. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | adresy localhost:5173 i :8080 | Zaufane źródła dla żądań POST. |
| `DJANGO_SECURE_COOKIES` | `0` | Ustaw `1` za HTTPS. |
| `DJANGO_DATA_DIR` | `backend/data` | Katalog z plikiem `db.sqlite3`. |
| `DJANGO_TIME_ZONE` | `Europe/Warsaw` | Strefa czasowa serwera. |
| `CZARKA_PORT` | `8080` | Port aplikacji w Dockerze. |

## API

Wszystkie ścieżki pod `/api/` wymagają zalogowania, z wyjątkiem `auth/config`, `auth/google`, `auth/dev-login` i `auth/logout`.
Żądania zapisujące muszą zawierać nagłówek `X-CSRFToken` (wartość z ciasteczka `csrftoken`).

| Metoda | Ścieżka | Opis |
| --- | --- | --- |
| GET | `/api/auth/config/` | Konfiguracja logowania + zalogowany użytkownik; ustawia ciasteczko CSRF |
| POST | `/api/auth/google/` | `{ "credential": "<token ID Google>" }` → logowanie |
| POST | `/api/auth/dev-login/` | `{ "email", "name"? }`, tylko gdy `DEV_LOGIN_ENABLED=1` |
| POST | `/api/auth/logout/` | Wylogowanie |
| GET | `/api/auth/me/` | Bieżący użytkownik |
| GET, POST | `/api/teas/` | Lista (`?kind=`, `?search=`, `?archived=true\|false\|all`) / nowa herbata |
| GET, PATCH, DELETE | `/api/teas/<id>/` | Herbata (usunięcie kasuje też jej parzenia) |
| GET, POST | `/api/sessions/` | Lista parzeń (`?tea=`, `?min_rating=`) / nowe parzenie z zaparzeniami |
| GET | `/api/sessions/export/` | Eksport dziennika do CSV (`?tea=<id>` ogranicza do jednej herbaty) |
| GET, PATCH, DELETE | `/api/sessions/<id>/` | Parzenie; przesłanie `infusions` zastępuje listę zaparzeń |

Przykład sesji parzenia:

```json
{
  "tea": 3,
  "method": "gongfu",
  "vessel": "gaiwan",
  "leaf_grams": "6.0",
  "water_ml": 100,
  "water_temp_c": 95,
  "rating": 9,
  "aroma": 8,
  "flavor_tags": ["roasted", "mineral"],
  "notes": "Długi, mineralny posmak.",
  "infusions": [{ "seconds": 20, "rating": 8 }, { "seconds": 15 }, { "seconds": 20, "note": "szczyt" }]
}
```
