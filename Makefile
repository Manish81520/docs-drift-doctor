PYTHON ?= python3
VENV := .venv/bin

.PHONY: install dev serve lint typecheck test test-e2e build check lock

install:
	$(PYTHON) -m venv .venv
	$(VENV)/python -m pip install --require-hashes -r requirements.lock
	npm --prefix web ci

dev:
	$(VENV)/python scripts/run.py dev

serve:
	$(VENV)/python scripts/run.py serve

lint:
	$(VENV)/ruff check backend scripts
	$(VENV)/ruff format --check backend scripts
	npm --prefix web run lint

typecheck:
	$(VENV)/mypy
	npm --prefix web run typecheck

test:
	$(VENV)/python -m pytest
	npm --prefix web test

test-e2e:
	npm --prefix web run test:e2e

build:
	$(VENV)/python -m compileall -q backend/docs_drift_doctor
	npm --prefix web run build

check:
	$(MAKE) lint
	$(MAKE) typecheck
	$(MAKE) test
	$(MAKE) build
	$(MAKE) test-e2e

lock:
	$(VENV)/pip-compile --allow-unsafe --strip-extras --generate-hashes --output-file requirements.lock requirements.in
