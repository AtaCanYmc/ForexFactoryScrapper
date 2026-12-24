![ForexFactoryScrapper Banner](docs/assets/banner.jpg)

# ForexFactoryScrapper

[![CI](https://github.com/AtaCanYmc/ForexFactoryScrapper/actions/workflows/ci.yml/badge.svg)](https://github.com/AtaCanYmc/ForexFactoryScrapper/actions)
[![Docs](https://img.shields.io/badge/docs-github--pages-blue.svg)](https://atacanymc.com.tr/ForexFactoryScrapper/)
[![Python](https://img.shields.io/badge/python-3.10%20%7C%203.11%20%7C%203.12-blue)](https://www.python.org/)
[![Release](https://img.shields.io/github/v/release/AtaCanYmc/ForexFactoryScrapper)](https://github.com/AtaCanYmc/ForexFactoryScrapper/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A self-hosted REST API that returns economic calendar events from ForexFactory, CryptoCraft, EnergyExch, and MetalsMine as JSON. Request one day from one source, or a date range across all four.

[Website](https://atacanymc.com.tr/ForexFactoryScrapper/) | [API guide](docs/api.md) | [Deployment guide](docs/deployment.md) | [84-second video](https://youtu.be/_nROisUlAeQ)

```bash
curl "http://localhost:5000/api/forex/daily?day=10&month=12&year=2026&offset=12&limit=1"
```

```json
{
  "limit": 1,
  "offset": 12,
  "results": [
    {
      "Actual": "3.7%",
      "Currency": "USD",
      "Event": "CPI y/y",
      "Forecast": "3.7%",
      "ID": "148355",
      "Impact": "high",
      "Previous": "3.7%",
      "Time": "10/12/2026 16:30"
    }
  ],
  "total": 17
}
```

## Table of Contents

- [Quick Start](#quick-start)
- [What It Does](#what-it-does)
- [API Reference](#api-reference)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Deployment](#deployment)
- [Development](#development)
- [Frequently Asked Questions](#frequently-asked-questions)
- [Project](#project)
- [License](#license)

## Quick Start

### Docker

```bash
git clone https://github.com/AtaCanYmc/ForexFactoryScrapper.git
cd ForexFactoryScrapper
docker build -t forexfactory-scrapper .
docker run -d -p 5000:5000 --name forexfactory-scrapper forexfactory-scrapper
```

Check that it is running:

```bash
curl -f http://localhost:5000/api/health
# {"status":"ok"}
```

### Python

Requires Python 3.10, 3.11, or 3.12. From a clone of the repository:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python main.py
```

The server listens on `http://127.0.0.1:5000`. Open `/swagger` for the interactive console or `/openapi.json` for the schema. No `.env` file is needed for the defaults.

On macOS, AirPlay Receiver can hold port 5000. Use another port with `PORT=5001 python main.py`.

## What It Does

- **Four sources, one record format.** Every source returns the same eight fields.
- **Date ranges.** `/api/bundle` merges sources over a range and reports a count for each.
- **Validation first.** Bad dates, sources, and pagination values return `400` before any upstream request.
- **Optional caching.** Keep upstream responses in process memory or share them through Redis.
- **Access control.** API keys and a per-client rate limit, both off by default.
- **Operations.** Prometheus metrics, JSON logs, request IDs, a Compose file with TLS, and a Helm chart.

## API Reference

| Method | Path | Required Parameters | Optional Parameters | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | None | None | HTML landing page with quick navigation links. |
| `GET` | `/api/hello` | None | None | Basic sanity check endpoint. |
| `GET` | `/api/health` | None | None | Service health check. Add `?probe=true` for upstream latency (ms) and peak memory (MB). |
| `GET` | `/api/forex/daily` | `day`, `month`, `year` | `limit`, `offset` | ForexFactory economic calendar events for a specific day. |
| `GET` | `/api/cryptocraft/daily` | `day`, `month`, `year` | `limit`, `offset` | CryptoCraft calendar events for a specific day. |
| `GET` | `/api/energyexch/daily` | `day`, `month`, `year` | `limit`, `offset` | EnergyExch calendar events for a specific day. |
| `GET` | `/api/metalsmine/daily` | `day`, `month`, `year` | `limit`, `offset` | MetalsMine calendar events for a specific day. |
| `GET` | `/api/bundle` | `start_date`, `end_date` | `sources`, `limit`, `offset` | Aggregated economic events across selected platforms for a date range. |
| `GET` | `/api/forex/sitemaps` | None | `start_date`, `end_date`, `max_pages`, `limit`, `offset` | Paginated sitemap URLs retrieved from ForexFactory. |
| `GET` | `/metrics` | None | None | Prometheus metrics: request count, latency histogram, cache hits, misses and hit ratio, rate-limit rejections. |
| `GET` | `/swagger` | None | None | Swagger UI documentation console. |
| `GET` | `/openapi.json` | None | None | Raw OpenAPI 3.0 schema definition. |

Parameters, record fields, error bodies, and known source differences are in the [API guide](docs/api.md).

Three behaviors to plan for:

- `/api/bundle` returns `200` even when a source fails. Check `source_breakdown` for a count of `0`.
- `Time` is `DD/MM/YYYY HH:MM` with no timezone. The portal chooses the timezone it shows to your server.
- Upstream portals can refuse automated requests. Daily endpoints then return `500`. Enable the cache to send fewer requests.

## Configuration

Set environment variables or copy [`.env.example`](.env.example) to `.env`. `make init` runs a wizard that writes the file for you. Every variable is optional.

| Variable | Type | Default | Required | Description |
| :--- | :--- | :--- | :---: | :--- |
| `HOST` | String | `127.0.0.1` | No | Network interface to bind the Flask server (`0.0.0.0` in Docker). |
| `PORT` | Integer | `5000` | No | Port number to accept incoming connections. |
| `DEBUG` | Boolean | `False` | No | Enable Flask debug reloader and error tracebacks. |
| `CORS_ORIGINS` | Comma-separated | `*` | No | Allowed CORS origin URLs. |
| `MAX_BUNDLE_DAYS` | Integer | `31` | No | Maximum difference in days between `start_date` and `end_date` on `/api/bundle`. |
| `MAX_SITEMAP_PAGES` | Integer | `100` | No | Upper bound for the sitemaps `max_pages` parameter. |
| `CACHE_TTL_SECONDS` | Integer | `0` | No | TTL for cached upstream responses. `0` disables caching. The backend is selected by `CACHE_BACKEND`. |
| `CACHE_MAX_ENTRIES` | Integer | `256` | No | Maximum entries in the memory cache. Ignored by the Redis backend. |
| `CACHE_BACKEND` | String | `memory` | No | `memory` is per process. `redis` shares the cache across replicas and needs `REDIS_URL`. Redis failures fall back to live upstream fetches. |
| `REDIS_URL` | String | `redis://localhost:6379/0` | No | Redis connection URL, used when `CACHE_BACKEND=redis`. |
| `API_KEYS` | String | empty | No | Comma-separated keys. When set, `/api/*` requires `X-API-Key: <key>` or `Authorization: Bearer <key>`. `/api/health` and `/metrics` stay open. |
| `RATE_LIMIT_PER_MINUTE` | Integer | `0` | No | Per-client request cap on `/api/*` (excluding `/api/health`). Exceeding it returns `429` with `Retry-After`. `0` disables. |
| `LOG_FORMAT` | String | `text` | No | `json` emits one JSON object per line, including a per-request access log. |
| `LOG_LEVEL` | String | `INFO` | No | Python logging level. |
| `TRUST_PROXY_HOPS` | Integer | `0` | No | Trusted reverse-proxy hops. Set `1` behind Caddy or an ingress so rate limiting sees the real client IP. |
| `DOTENV_PATH` | String (Path) | None | No | Explicit file path to load environment variables from. |

## Architecture

This repository is the HTTP layer only. Fetching and HTML parsing live in [`forex-pytory`](https://github.com/AtaCanYmc/forex-pytory), so a change in a portal's markup is fixed there and picked up here with a version bump.

![ForexFactoryScrapper System Architecture](docs/assets/architecture.svg)

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant K as Cache
  participant P as forex-pytory
  participant U as Portal
  C->>A: GET /api/forex/daily
  A->>A: check API key and rate limit
  A->>A: validate parameters
  A->>K: look up source and URL
  alt cached
    K-->>A: records
  else not cached, or cache disabled
    A->>P: get_records(url)
    P->>U: fetch calendar page
    U-->>P: HTML
    P-->>A: records
  end
  A-->>C: JSON with X-Request-ID
```

<details>
<summary>Repository layout</summary>

```text
.
├── src/
│   ├── app.py                  # Flask app and blueprint registration
│   ├── middleware.py           # request id, API key, headers, access log
│   ├── performance.py          # cache, rate limit, upstream probe
│   ├── metrics.py              # Prometheus collectors and renderer
│   ├── openapi_spec.py         # OpenAPI 3.0.0 document
│   ├── routes/                 # one blueprint per data source and helper
│   └── templates/              # welcome page and Swagger UI
├── tests/                      # pytest suite
├── bruno/                      # Bruno API contract collection
├── pages/                      # GitHub Pages site published by docs.yml
├── docs/                       # API and deployment guides, README images
├── deploy/                     # Caddyfile and Helm chart
├── scripts/                    # .env wizard, curl examples, port helper
├── notebook/                   # exploratory notebook
├── postman/                    # legacy Postman collection
├── main.py                     # entry point
├── Dockerfile
├── docker-compose.yml
├── Makefile
└── requirements.txt
```

</details>

## Deployment

Docker Compose runs the API behind Caddy, which obtains and renews the TLS certificate:

```bash
DOMAIN=api.example.com docker compose up -d
```

A Helm chart is in `deploy/helm/forexfactory-scrapper`. The [deployment guide](docs/deployment.md) covers both, plus API keys, Redis, metrics, and a checklist for public instances.

## Development

```bash
make venv
make install-dev
make check
```

`make check` runs flake8, `black --check`, bandit, and pytest, the same Python checks as CI. Tests replace all network calls. CI also builds the Docker image, renders the Helm chart, and runs the offline [Bruno](https://www.usebruno.com/) requests in `bruno/`.

<details>
<summary>All make targets</summary>

| Command | Description |
| :--- | :--- |
| `make venv` | Create `.venv`. |
| `make init` | Interactive wizard that writes `.env` (`python scripts/init_wizard.py --defaults` for no prompts). |
| `make install` | Install runtime and test dependencies. |
| `make install-dev` | Install black, flake8, and bandit. |
| `make run` | Start the API server locally. |
| `make test` | Run the pytest suite. |
| `make lint` | Run flake8 and `black --check`. |
| `make format` | Auto-format with black. |
| `make security` | Run the bandit scan used in CI. |
| `make check` | Run lint, security, and tests (mirrors CI). |
| `make docker-build` | Build the container image. |
| `make docker-run` | Run the container in the background. |
| `make docker-stop` | Stop and remove the container. |
| `make docker-logs` | Follow container logs. |
| `make clean` | Remove caches and temporary artifacts. |

</details>

## Frequently Asked Questions

### Why is parsing in a separate package?

HTTP concerns and HTML parsing change for different reasons. `forex-pytory` can be fixed, tested, and used without this API. A parser fix reaches this service when the pinned version in `requirements.txt` is raised.

### Does the service store calendar data?

No. There is no database. Each request fetches live data unless `CACHE_TTL_SECONDS` is above `0`.

### Why does the same event appear more than once in a bundle?

Portals share events. The US CPI release is listed by all four, with the same `ID`. Remove duplicates by `ID` if you combine sources, and note that `Impact` can differ between them.

### Is this affiliated with ForexFactory?

No. This is an independent project. Review the terms of each portal before you run it, and keep request volume low.

## Project

- [Roadmap](ROADMAP.md) lists shipped and planned work.
- [Changelog](CHANGELOG.md) records each release.
- [Contributing](CONTRIBUTING.md) covers setup, commit format, and the pull request checklist.
- [Security policy](SECURITY.md) explains how to report a vulnerability privately.

## License

[MIT](LICENSE). Copyright (c) 2026 Ata Can Yaymacı.
