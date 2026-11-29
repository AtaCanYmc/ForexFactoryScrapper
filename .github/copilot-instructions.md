# GitHub Copilot instructions

## Repository purpose

ForexFactoryScrapper is a Flask REST API, not a scraping library. The HTTP layer validates
requests, paginates and serializes results, adds middleware, caches responses, and maintains
the API contract. Python 3.10 through 3.12 is supported.

All HTML retrieval and DOM parsing belongs to the pinned external package
`forex-pytory==0.1.0` (`forex_pytory.core.scraper.*`). Do not add scraping logic to this
repository or patch the upstream package locally.

## Setup and commands

Prefer `.venv/bin/python`; the Makefile selects it automatically when `.venv` exists.

```bash
make venv
make install-dev
make run
make test
make lint
make security
make check
```

- `make run` serves at `http://127.0.0.1:5000`; `/api/health` is the smoke-test endpoint.
- `make test` runs the complete pytest suite.
- `make lint` runs flake8 and `black --check .`.
- `make security` runs `bandit -q -r src/`.
- `make check` is the full local gate: lint, security scan, then pytest.
- `.venv/bin/python -m pytest -q` also runs the full suite.
- Single test:
  `.venv/bin/python -m pytest tests/test_app.py::test_forexfactory_daily_success -q`
- Single test file:
  `.venv/bin/python -m pytest tests/test_security.py -q`

The root is the pytest working directory. Tests use `app.test_client()` and mock scraper
functions; they must not depend on live network access. Pre-commit can be run with
`pre-commit run --all-files`.

CI also validates the Helm chart and the offline subset of the Bruno API contract. For Helm
changes, run `helm lint deploy/helm/forexfactory-scrapper` and
`helm template ci deploy/helm/forexfactory-scrapper >/dev/null`.

## Architecture

`main.py` is a compatibility wrapper. The Flask application is created in `src/app.py` and
can be started through `run_app()`. `.env` loading happens at startup, with `DOTENV_PATH`
overriding the normal `.env` search.

- `src/routes/` contains one blueprint per source: Forex, CryptoCraft, EnergyExch,
  MetalsMine, bundle, sitemap, helpers, root, and Swagger.
- `src/routes/common_helpers.py` owns shared date and paging validation.
- `src/performance.py` owns memory/Redis caching, the per-client rate limiter, and the
  upstream probe. Cache keys use `ffs:<scraper.__name__>:<url>`.
- `src/middleware.py` owns API-key authentication, request IDs, security headers, access
  logging, and rate-limit registration.
- `src/metrics.py` provides the Prometheus renderer and counters.
- `src/openapi_spec.py` is the hand-maintained OpenAPI 3.0 document.
- `src/routes/error_handlers.py` provides the centralized Flask error responses.

The route modules import site-specific scraper objects directly from
`forex_pytory.core.scraper`. Do not restore a default scraper in `src/app.py` or `main.py`.
`get_records` and `get_url` in those modules are intentionally `None` placeholders for
backward-compatible assignment or test monkeypatching.

The request lifecycle is route validation, `get_url(...)`, `cached_get_records(...)`, Pydantic
`model_dump(by_alias=True)`, pagination, and JSON response construction. Redis-restored
records use `_Dumped`, whose `model_dump()` behavior is only intended to support that same
serialization path.

## Route and validation conventions

Use the existing blueprints and shared helpers instead of duplicating date or paging logic.
The standard limits are `limit` 0-500 and `offset` 0-100000. Daily dates are range-checked
and verified as real calendar dates. Bundle sources are `forex`, `crypto`, `metal`, and
`energy`; `MAX_BUNDLE_DAYS` defaults to 31. Sitemaps use `1` through `MAX_SITEMAP_PAGES`,
with a route default of 10.

Every response should retain `X-Request-ID`. API-key checks run for `/api/*` except
`/api/health`; `/metrics` is outside `/api/*` and is exempt. `RATE_LIMIT_PER_MINUTE=0`
disables rate limiting. For proxy deployments, set `TRUST_PROXY_HOPS` so client addresses
and rate limits reflect the real source.

Configuration values are read at different times. Startup settings include `HOST`, `PORT`,
`DEBUG`, `CORS_ORIGINS`, `TRUST_PROXY_HOPS`, `DOTENV_PATH`, `LOG_FORMAT`, and `LOG_LEVEL`;
bundle and sitemap limits are read when modules import. Cache, Redis, API-key, and rate-limit
settings are generally read per call or request. Preserve this behavior when changing config
and write tests that use `monkeypatch.setenv` for per-request/per-call values.

## Testing conventions

Place route tests in `tests/test_app.py`, security and middleware tests in
`tests/test_security.py`, and setup-wizard tests in `tests/test_init_wizard.py`.

Mock the specific pinned scraper module used by the route, for example
`forex_pytory.core.scraper.forex_factory_scraper.get_url` and
`forex_pytory.core.scraper.forex_factory_scraper.get_records`. Do not make tests call live
portals. When testing caching or Redis, use the repository's fake `_redis_client` pattern
instead of starting a Redis server.

## Contract synchronization

For endpoint, environment-variable, limit, or response-shape changes, update the API contract
and documentation together:

- `src/openapi_spec.py`
- `README.md`
- `.env.example`
- `pages/llms.txt`
- the matching request in `bruno/`

Configuration changes may also require `scripts/init_wizard.py`, Docker Compose, and
`deploy/helm/forexfactory-scrapper/values.yaml` or chart templates.

Do not hand-edit `version.txt`, `CHANGELOG.md`, `src/openapi_spec.py` `info.version`,
or `deploy/helm/forexfactory-scrapper/Chart.yaml`. Release Please owns version files and
creates tags from Conventional Commits.
