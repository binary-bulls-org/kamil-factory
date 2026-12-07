#!/usr/bin/env sh
# Fresh backend for end-to-end tests: empty database, developer login enabled.
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PYTHON="${PYTHON:-$ROOT/.venv/bin/python}"
export DJANGO_DATA_DIR="$ROOT/tests/e2e/.data"
export DEV_LOGIN_ENABLED=1
export DJANGO_DEBUG=1
rm -rf "$DJANGO_DATA_DIR"
cd "$ROOT/backend"
"$PYTHON" manage.py migrate --noinput >/dev/null
exec "$PYTHON" manage.py runserver "127.0.0.1:${E2E_BACKEND_PORT:-8001}" --noreload
