# Deployment guide

[Back to README](../README.md) | [API guide](api.md)

- [Docker Compose with TLS](#docker-compose-with-tls)
- [Kubernetes](#kubernetes)
- [Public instance checklist](#public-instance-checklist)
- [Caching](#caching)
- [Reverse proxies](#reverse-proxies)
- [Metrics](#metrics)
- [Logs](#logs)
- [Troubleshooting](#troubleshooting)

The service runs on Flask's built-in server. Put a reverse proxy in front of any instance that is reachable from the internet. Both setups below include or expect one.

## Docker Compose with TLS

`docker-compose.yml` runs the API behind Caddy. The API container has a read-only filesystem, no Linux capabilities, and no published port.

```bash
DOMAIN=api.example.com docker compose up -d
curl -f https://api.example.com/api/health
```

Ports 80 and 443 must reach the host so Caddy can obtain a Let's Encrypt certificate. Without `DOMAIN`, Caddy serves `localhost` with its own internal certificate.

Compose changes three defaults:

| Variable | Compose default | Application default |
| :--- | :--- | :--- |
| `CACHE_TTL_SECONDS` | `300` | `0` |
| `RATE_LIMIT_PER_MINUTE` | `60` | `0` |
| `LOG_FORMAT` | `json` | `text` |

Only variables listed under `app.environment` reach the container. To require API keys, add this line there and set `API_KEYS` in your shell or `.env`:

```yaml
API_KEYS: ${API_KEYS:-}
```

## Kubernetes

The chart in `deploy/helm/forexfactory-scrapper` includes health probes, a non-root read-only container, and an optional Ingress. Build and push the image to your own registry first.

```bash
helm install ffs deploy/helm/forexfactory-scrapper \
  --set image.repository=registry.example.com/forexfactory-scrapper \
  --set ingress.enabled=true \
  --set ingress.host=api.example.com \
  --set ingress.tls.enabled=true
```

An empty `image.tag` uses the chart's `appVersion`. Environment variables go under `env` in `values.yaml`.

The memory cache and the rate limit are kept per process. With more than one replica, use Redis for the cache and expect each replica to count requests separately.

## Public instance checklist

- Set `API_KEYS`. Generate a key with `openssl rand -hex 32`.
- Set `RATE_LIMIT_PER_MINUTE`.
- Set `CACHE_TTL_SECONDS` to reduce upstream requests.
- Set `CORS_ORIGINS` to your own origins. The default allows any origin.
- Set `TRUST_PROXY_HOPS` to the exact number of proxies in front of the service.
- Block `/metrics` at the proxy. It has no authentication.
- Keep `DEBUG=False`. Debug mode exposes an interactive console.
- Review the terms of each portal you request.

## Caching

The cache is off by default. `CACHE_TTL_SECONDS` sets how long each source and day is kept.

| Backend | Scope | Limit | On failure |
| :--- | :--- | :--- | :--- |
| `memory` | One process, lost on restart | `CACHE_MAX_ENTRIES` | Not applicable |
| `redis` | Shared by all replicas | Redis memory policy | Fetches from the portal and logs a warning |

```bash
CACHE_BACKEND=redis REDIS_URL=redis://localhost:6379/0 CACHE_TTL_SECONDS=300 python main.py
```

`Actual` values appear when an event is released. A long TTL delays them by up to the same time.

## Reverse proxies

Behind a proxy, every request seems to come from the proxy's address, so all clients share one rate limit. Set `TRUST_PROXY_HOPS=1` for a single proxy such as Caddy or an ingress controller. Compose and the Helm chart already do this.

Leave it at `0` when clients connect directly. Otherwise they can forge `X-Forwarded-For` and avoid the limit.

## Metrics

`GET /metrics` returns Prometheus text format.

| Metric | Type | Labels |
| :--- | :--- | :--- |
| `ffs_http_requests_total` | Counter | `method`, `route`, `status` |
| `ffs_http_request_duration_seconds` | Histogram | `method`, `route` |
| `ffs_cache_hits_total` | Counter | None |
| `ffs_cache_misses_total` | Counter | None |
| `ffs_cache_hit_ratio` | Gauge | None |
| `ffs_rate_limit_rejections_total` | Counter | None |

Values are kept per process and reset on restart.

```yaml
scrape_configs:
  - job_name: forexfactory-scrapper
    static_configs:
      - targets: ["localhost:5000"]
```

## Logs

`LOG_FORMAT=json` writes one JSON object per line. Each request logs its method, path, status, duration, client address, and request ID. `LOG_LEVEL` accepts standard Python level names.

## Troubleshooting

| Symptom | Likely cause | Action |
| :--- | :--- | :--- |
| Daily endpoint returns `500` with `Failed to fetch data` | The portal refused the request or changed its markup | Check the log for the upstream status. Retry later and enable the cache. For parser errors, check for a newer `forex-pytory`. |
| `source_breakdown` shows `0` for a source | The source failed or has no events | Call its daily endpoint, which reports failures. |
| Times are offset by whole hours | The portal picked a timezone for your server | See [Time](api.md#time). |
| Many clients receive `429` together | They share the proxy's address | Set `TRUST_PROXY_HOPS`. |
| `Port 5000 is already in use` | Another process, or AirPlay Receiver on macOS | Set `PORT=5001`. |
