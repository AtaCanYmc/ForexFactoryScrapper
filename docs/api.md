# API guide

[Back to README](../README.md) | [Deployment guide](deployment.md)

All endpoints use `GET` and return JSON unless noted. Examples assume the service runs at `http://localhost:5000`. A running instance also serves Swagger UI at `/swagger` and the OpenAPI 3.0 document at `/openapi.json`.

- [Daily events](#daily-events)
- [Event record](#event-record)
- [Bundle](#bundle)
- [Sitemaps](#sitemaps)
- [Health](#health)
- [Pagination](#pagination)
- [Authentication](#authentication)
- [Rate limiting](#rate-limiting)
- [Errors](#errors)
- [Request IDs](#request-ids)

## Daily events

One day from one source.

| Path | Source |
| :--- | :--- |
| `/api/forex/daily` | ForexFactory |
| `/api/cryptocraft/daily` | CryptoCraft |
| `/api/energyexch/daily` | EnergyExch |
| `/api/metalsmine/daily` | MetalsMine |

| Parameter | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `day` | Integer | Yes | Day of the month, 1 to 31. |
| `month` | Integer | Yes | Month, 1 to 12. |
| `year` | Integer | Yes | Year, 1900 to 2100. |
| `limit` | Integer | No | Maximum records to return, 0 to 500. |
| `offset` | Integer | No | Records to skip, 0 to 100000. |

The date must exist. `day=31&month=2` returns `400`.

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

`total` counts all records for the day before pagination.

## Event record

Field names are capitalized. Values are strings, copied from the portal without numeric conversion.

| Field | Description |
| :--- | :--- |
| `ID` | Portal event ID. The same event has the same ID on every portal. Can be `null`. |
| `Time` | `DD/MM/YYYY HH:MM` in 24-hour format. See [Time](#time). |
| `Currency` | Currency code on ForexFactory. See [Differences between sources](#differences-between-sources). |
| `Event` | Event name. |
| `Impact` | `low`, `medium`, `high`, or `n/a`. |
| `Actual` | Released value, such as `193K` or `-0.1%`. |
| `Forecast` | Expected value. |
| `Previous` | Value from the previous period. |

An empty cell on the portal is returned as `n/a`.

### Time

`Time` has no timezone. It is the time the portal displays to your server, and portals can choose that from the server's location. Compare a known release against its official time before you schedule anything from this field.

All-day events use `00:00`.

### Differences between sources

CryptoCraft, EnergyExch, and MetalsMine have no currency column. For these sources:

- `Currency` is not meaningful. It is usually `n/a` and can contain a time such as `11:30am`.
- The country is a prefix in `Event`, for example `US CPI y/y`.
- `Impact` is rated for that market. Natural Gas Storage can be `low` on ForexFactory and `high` on EnergyExch for the same `ID`.

## Bundle

`GET /api/bundle` merges one or more sources over a date range.

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `start_date` | `YYYY-MM-DD` | Required | First day, inclusive. |
| `end_date` | `YYYY-MM-DD` | Required | Last day, inclusive. |
| `sources` | String | `forex` | Comma-separated list of `forex`, `crypto`, `metal`, `energy`. |
| `limit` | Integer | None | Maximum records to return, 0 to 500. |
| `offset` | Integer | `0` | Records to skip, 0 to 100000. |

`end_date` can be at most `MAX_BUNDLE_DAYS` after `start_date`. The default is 31.

```bash
curl "http://localhost:5000/api/bundle?sources=crypto,metal&start_date=2026-12-10&end_date=2026-12-10&limit=1"
```

```json
{
  "end_date": "2026-12-10",
  "limit": 1,
  "offset": 0,
  "results": [
    {
      "Actual": "n/a",
      "Currency": "11:30am",
      "Event": "SZ SNB Monetary Policy Assessment",
      "Forecast": "n/a",
      "ID": "147413",
      "Impact": "low",
      "Previous": "n/a",
      "Time": "10/12/2026 11:30",
      "_date": "2026-12-10",
      "_source": "crypto"
    }
  ],
  "source_breakdown": {
    "crypto": 8,
    "metal": 14
  },
  "sources": ["crypto", "metal"],
  "start_date": "2026-12-10",
  "total": 22
}
```

Each record gains `_source` and `_date`. Results are grouped by source in the order you list them, then by day.

### Failed days and sources

The bundle endpoint skips any day it cannot fetch and still returns `200`. A failed source has a count of `0` in `source_breakdown`, which looks the same as a source with no events. A lower count than expected can mean that some days failed. The service log has a warning for each failure.

### Request volume

The service fetches one page per source per day, one after another. Seven days from four sources is 28 upstream requests. Enable the cache for repeated ranges, and set client timeouts to match.

## Sitemaps

`GET /api/forex/sitemaps` lists URLs from the ForexFactory sitemap index.

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `start_date` | `YYYY-MM-DD` | None | Drop URLs last modified before this date. |
| `end_date` | `YYYY-MM-DD` | None | Drop URLs last modified after this date. |
| `max_pages` | Integer | `10` | Child sitemaps to read, 1 to `MAX_SITEMAP_PAGES`. |
| `limit` | Integer | None | Maximum records to return, 0 to 500. |
| `offset` | Integer | `0` | Records to skip, 0 to 100000. |

The response has `total`, `offset`, `limit`, and `results`. Each result has a `url` and a `lastmod`. `lastmod` is an HTTP date such as `Wed, 20 May 2026 00:00:00 GMT`, or `null`. URLs without a date are kept by the date filters. This endpoint does not use the cache.

## Health

`GET /api/health` returns `{"status": "ok"}` when the process is running. It does not contact a portal.

Add `?probe=true` to test the connection to `www.forexfactory.com`:

```json
{
  "memory_mb": 72.1,
  "status": "ok",
  "upstream": {
    "latency_ms": 95.5,
    "reachable": true,
    "status": 403
  }
}
```

`reachable` means the portal answered, whatever the status code. Read `upstream.status` to see whether it accepted the request. When there is no answer, `upstream.error` replaces `upstream.status`. `memory_mb` is the peak memory of the process.

## Pagination

`limit` and `offset` apply after all records are fetched, so a small `limit` does not reduce upstream requests. Without `limit`, every record is returned. An `offset` past the end returns an empty `results` list.

## Authentication

Authentication is off until `API_KEYS` is set. Then every `/api/*` path except `/api/health` needs one of these headers:

```text
X-API-Key: <key>
Authorization: Bearer <key>
```

`/metrics`, `/swagger`, and `/openapi.json` stay open.

## Rate limiting

`RATE_LIMIT_PER_MINUTE` caps each client IP over a sliding 60-second window. `/api/health` is not counted. A rejected request returns `429` with a `Retry-After` header in seconds.

## Errors

Every error body is JSON with an `error` string. Other fields depend on where the error was raised.

| Status | Body | Cause |
| :---: | :--- | :--- |
| `400` | `{"error": "Missing one or more required parameters: day, month, year"}` | Invalid parameter on a daily or sitemap endpoint. |
| `400` | `{"error": "Invalid date parameters", "message": "..."}` | Invalid parameter on `/api/bundle`. |
| `401` | `{"error": "Missing or invalid API key"}` | `API_KEYS` is set and no valid key was sent. |
| `404` | `{"error": "Not Found", "message": "...", "status": "error", "code": 404, "correlation_id": "..."}` | Unknown path. |
| `429` | `{"error": "Rate limit exceeded"}` | Rate limit reached. |
| `500` | `{"error": "Failed to fetch data"}` | A daily endpoint could not read the portal. |
| `500` | `{"error": "Internal Server Error", "message": "...", "status": "error", "code": 500, "correlation_id": "..."}` | Unhandled exception. |

## Request IDs

Every response has an `X-Request-ID` header. Send your own value to trace a request across services, or let the API generate one. With `LOG_FORMAT=json`, the same value is in the access log.
