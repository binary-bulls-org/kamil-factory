# Czarka — common tasks. Run `make help` for the list.

PYTHON ?= python3
VENV   := .venv
PY     := $(VENV)/bin/python

.PHONY: help install dev backend frontend test test-backend test-frontend test-e2e docker-up docker-down

help:
	@echo "make install        - create .venv, install Python and Node dependencies"
	@echo "make dev            - backend + frontend, no sign-in at all: http://localhost:5173"
	@echo "make backend        - run Django on http://127.0.0.1:8000 (dev login on)"
	@echo "make frontend       - run Vite on http://localhost:5173"
	@echo "make test           - backend + frontend tests"
	@echo "make test-e2e       - end-to-end tests in a real browser"
	@echo "make docker-up      - build and start everything on http://localhost:8080"
	@echo "make docker-down    - stop the Docker stack"

install:
	$(PYTHON) -m venv $(VENV)
	$(PY) -m pip install -r backend/requirements-dev.txt
	npm --prefix frontend install
	npm --prefix tests/e2e install

# Development mode without sign-in: both servers in one terminal, Ctrl+C stops both.
dev:
	@trap 'kill 0' INT TERM EXIT; \
	DEV_NO_LOGIN=1 $(MAKE) --no-print-directory backend & \
	$(MAKE) --no-print-directory frontend

backend:
	cd backend && DEV_LOGIN_ENABLED=$${DEV_LOGIN_ENABLED:-1} ../$(PY) manage.py migrate && \
		DEV_LOGIN_ENABLED=$${DEV_LOGIN_ENABLED:-1} ../$(PY) manage.py runserver 127.0.0.1:8000

frontend:
	npm --prefix frontend run dev

test: test-backend test-frontend

test-backend:
	$(PY) -m pytest

test-frontend:
	npm --prefix frontend test

test-e2e:
	npm --prefix tests/e2e test

docker-up:
	docker compose up --build -d
	@echo "Czarka is running on http://localhost:$${CZARKA_PORT:-8080}"

docker-down:
	docker compose down
