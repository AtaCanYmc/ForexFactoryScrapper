# AGENTS.md

## Project

ForexFactoryScrapper is a Flask REST API that serves economic calendar events scraped from
ForexFactory, CryptoCraft, EnergyExch, and MetalsMine. This repo is only the HTTP layer:
request validation, pagination, CORS, caching, rate limiting, OpenAPI schema. All HTML
extraction and DOM parsing lives in the external pinned package `forex-pytory==0.1.0`
(`forex_pytory.core.scraper.*`); do not add scraping logic here or patch it locally.

Python 3.10-3.12. No database; no pytest config files; tests run from repo root.
Human-facing docs and contribution rules: `README.md`, `CONTRIBUTING.md`.

## Commands

Prefer `.venv/bin/python`; the `Makefile` auto-selects `.venv/bin/python` when `.venv` exists
(`make venv`, `make install-dev` to bootstrap).

- `make check` - full local gate mirroring CI: flake8 + `black --check .` + `bandit -q -r src/` + `pytest -q`.
- `make test` / `.venv/bin/python -m pytest -q` - test suite.
- Single test: `.venv/bin/python -m pytest tests/test_app.py::test_forexfactory_daily_success -q`.
- Single file: `.venv/bin/python -m pytest tests/test_security.py -q`.
- `make lint` (flake8 + black check), `make format` (black), `make security` (bandit, `src/` only).
- Local gotcha: `.flake8` does not exclude gitignored `brag-output/`; flake8 scans it, so local
  `make lint`/`make check` can fail on generated files there. It's absent in CI checkouts.
  Black respects `.gitignore`.
- `make run` / `.venv/bin/python main.py` - serve on `http://127.0.0.1:5000`; `/api/health` for smoke checks.
- `make init` / `.venv/bin/python scripts/init_wizard.py [--defaults]` - write `.env`; `--output` to redirect.
- Pre-commit: `pre-commit install` then `pre-commit run --all-files`. Hooks pin black 23.12.0 and
  flake8 6.1.0 with `language_version: python3.14` for hook envs; `make lint`/CI use the installed
  versions, so results can differ.

Style: black; flake8 `max-line-length = 125`, ignore `E203,W503` (`.flake8`); `.editorconfig`
(4-space Python). Never hand-edit versions or changelog; see Releases below.

## Architecture

- `main.py` is a thin wrapper; the real app is `src.app.app` (`run_app()`). `.env` is loaded with
  python-dotenv at import; `DOTENV_PATH` overrides, otherwise `.env` in cwd or a parent is used.
  Env is read once at startup for `HOST`, `PORT`, `DEBUG`, `CORS_ORIGINS`, `LOG_*`,
  `TRUST_PROXY_HOPS`, `DOTENV_PATH`, and at module import for `MAX_BUNDLE_DAYS` /
  `MAX_SITEMAP_PAGES`; but per request/call for `API_KEYS`, `RATE_LIMIT_PER_MINUTE`,
  `CACHE_TTL_SECONDS`, `CACHE_BACKEND`, `CACHE_MAX_ENTRIES`, `REDIS_URL`.
- `src/app.py` sets `get_records = None` and `get_url = None`, and `main.py` re-exposes them.
  This is deliberate: do NOT wire a default scraper. Routes import site-specific scrapers
  (`forex_factory_scraper`, `crypto_craft_scraper`, `energy_exch_scraper`, `metals_mine_scraper`,
  `forexfactory_sitemap`) from `forex_pytory.core.scraper`.
- Blueprint registration, middleware, and error-handler registration in `src/app.py` are wrapped
  in `try/except` that only logs; a broken module silently yields an app with missing routes.
- Routes in `src/routes/`, one blueprint per source (`forex_bp`, `crypto_bp`, `energy_bp`,
  `metals_bp`, `bundle_bp`, `sitemap_bp`, `helper_bp`, `root_bp`, swagger). `register_blueprints`
  in `src/routes/__init__.py`. Shared validation in `src/routes/common_helpers.py`
  (`_validate_date_params`, `_validate_paging_params`; limit 0-500, offset 0-100000; day/month/year
  range-checked plus real-calendar check). Bundle `sources` names: `forex`, `crypto`, `metal`,
  `energy`. Bundle date span capped by `MAX_BUNDLE_DAYS` (default 31); sitemap `max_pages` 1-`MAX_SITEMAP_PAGES`.
- `src/performance.py`: `cached_get_records(scraper, url)`; cache key `ffs:<scraper.__name__>:<url>`;
  `CACHE_TTL_SECONDS=0` disables; `CACHE_BACKEND=memory|redis`; Redis failures fall back to live
  upstream; Redis-restored records are `_Dumped` (only `model_dump()`); rate limit per client on
  `/api/*` except `/api/health`; upstream probe hits `www.forexfactory.com`. Records are pydantic
  models; serialized with `model_dump(by_alias=True)`.
- `src/middleware.py`: `X-Request-ID` (inbound reused, echoed back), `X-API-Key` or
  `Authorization: Bearer` vs `API_KEYS`, `/api/health` and `/metrics` exempt, security headers.
  `TRUST_PROXY_HOPS` wraps `ProxyFix`. `src/metrics.py`: Prometheus rendering on `/metrics`.
  `src/openapi_spec.py`: hand-maintained `OPENAPI_SPEC`, served at `/openapi.json` + `/swagger`.
- `src/logging_config.py`; `LOG_FORMAT=json`, `LOG_LEVEL`. `src/routes/error_handlers.py`.
- App layout: `src/app.py`, `src/routes/`, `src/templates/`, `src/middleware.py`,
  `src/performance.py`, `src/metrics.py`, `src/openapi_spec.py`, `src/logging_config.py`.

## Testing

`tests/` (pytest): `test_app.py` routes, `test_security.py` headers/validation/defaults/redis,
`test_init_wizard.py`. No live network: `unittest.mock.patch` / `monkeypatch` patch
`forex_pytory.core.scraper.<scraper>.get_url` / `.get_records`; app fixture `app.test_client()`.
Redis tests inject a fake `performance._redis_client`. Cache/rate-limit envs are read per call,
so `monkeypatch.setenv` works; `MAX_BUNDLE_DAYS` / `MAX_SITEMAP_PAGES` are read at import.
New or changed behavior needs a pytest case.

API contract: `bruno/` Bruno collection (`bruno/environments/local.bru`; `bru run --env local`
from `bruno/`; start API first; daily/bundle/sitemap/probe need outbound network, rest offline).
CI runs an offline subset. `postman/` is legacy.

## Configuration

Optional `.env` (gitignored; template `.env.example`; `make init`). Keys: `HOST`, `PORT`, `DEBUG`,
`CORS_ORIGINS`, `MAX_BUNDLE_DAYS`, `MAX_SITEMAP_PAGES`, `CACHE_TTL_SECONDS`, `CACHE_MAX_ENTRIES`,
`CACHE_BACKEND`, `REDIS_URL`, `API_KEYS`, `RATE_LIMIT_PER_MINUTE`, `LOG_FORMAT`, `LOG_LEVEL`,
`TRUST_PROXY_HOPS`, `DOTENV_PATH`. Redis backend needs a reachable Redis; redis tests need no server.
No secrets in commits; `.env`, `.env.*` ignored (`.env.example` kept).

## Keeping docs and API contract in sync

When an endpoint, env var, limit, or response shape changes, update all of these together
(CONTRIBUTING checklist):

- `src/openapi_spec.py` (OpenAPI 3.0.0; `/openapi.json`, `/swagger`)
- `README.md` endpoint + configuration tables
- `docs/api.md` (parameters, record fields, errors) and `docs/deployment.md` (operations)
- `pages/index.html` tables and the request builder in `pages/index.js`
- `.env.example`
- `pages/llms.txt` (GitHub Pages site `pages/`, published by `docs.yml`; site files checked by `docs.yml`)
- matching request in `bruno/`

Also `scripts/init_wizard.py` `SETTINGS` for new env vars, and the env list passed by
`docker-compose.yml` / Helm `values.yaml` when relevant.

## CI and releases

CI (`.github/workflows/ci.yml`): on py3.10-3.12, `bandit -r src/`, `black --check .`, `flake8`,
`pytest -q`; `helm lint` + `helm template` for `deploy/helm/forexfactory-scrapper`; Docker image build + container health check; offline Bruno
contract job on py3.12 starting `python main.py`. `well-document-gate.yml`: required files
(README/LICENSE/CONTRIBUTING/SECURITY/ROADMAP), no em-dash and no buzzwords in README, all
relative Markdown links must resolve (scans every `*.md`, including this file). `docs.yml` deploys
`pages/`. `release-please.yml` on `main`.

Docker: `make docker-build` (python:3.12-slim, non-root, `HOST=0.0.0.0`, port 5000);
`docker-compose.yml` app + Caddy TLS; `deploy/helm/...` chart; `deploy/Caddyfile`.
`scripts/curl_examples.sh`, `scripts/free_port.sh`. `notebook/`, `docs/assets/`, `brag-output/`
are not part of the service.

Releases: Conventional Commits; branch `feat/`|`fix/`|`chore/`|`docs/` + description; PRs target
`main`; template `.github/PULL_REQUEST_TEMPLATE`. Release Please owns versions: do NOT edit
`version.txt`, `CHANGELOG.md`, `src/openapi_spec.py` `info.version` (marked
`x-release-please-version`), or `deploy/helm/forexfactory-scrapper/Chart.yaml`
(`version` + `appVersion`); it derives them from Conventional Commits and creates `vX.Y.Z` +
floating `vX` tags. New versioned files go in `release-please-config.json` `extra-files` with
`x-release-please-version`. Config: `release-please-config.json`, `.release-please-manifest.json`.
