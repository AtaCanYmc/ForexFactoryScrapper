# Changelog

## [2.3.0](https://github.com/AtaCanYmc/ForexFactoryScrapper/compare/v2.2.0...v2.3.0) (2026-12-24)


### Features

* add explainer video link to documentation and index ([3dbc391](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/3dbc3919e628bdac0b56938465e4951efae90043))


### Bug Fixes

* **docker:** use python 3.12 base image ([9cf8164](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/9cf81647aa9e01f2a998a7c7da8f17e2a85fe3b0))

## [2.2.0](https://github.com/AtaCanYmc/ForexFactoryScrapper/compare/v2.1.0...v2.2.0) (2026-11-27)


### Features

* Prometheus metrics, API key auth, Redis cache backend, Helm CI (v2.3.0) ([8bdcebc](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/8bdcebcb9d197f7e38975f6a6047ca1e90a064f8))

## [2.1.0](https://github.com/AtaCanYmc/ForexFactoryScrapper/compare/v2.0.1...v2.1.0) (2026-11-27)


### Features

* add TTL cache, per-client rate limit, health probe metrics (v2.1.0) ([f11f20d](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/f11f20d81e893640c81506fdcda910af2713024c))
* JSON logging, proxy trust, docker-compose with Caddy TLS, Helm chart (v2.2.0) ([55cde84](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/55cde845cff459e3431af24919bb3ad120e77aa9))
* **pages:** redesign GitHub Pages with modern web, SEO, and AI-SEO ([8bc028b](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/8bc028b1ac0586e7e3660ae93b3b2fe579e3d075))
* **scripts:** add interactive .env init wizard ([dcdb955](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/dcdb95519661cf71e7874eb084290edc9cfe5a60))


### Bug Fixes

* **ci:** set read-only workflow permissions (CodeQL [#1](https://github.com/AtaCanYmc/ForexFactoryScrapper/issues/1), [#2](https://github.com/AtaCanYmc/ForexFactoryScrapper/issues/2)) ([5100abc](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/5100abcd389c6d57bee97762fcb5bca67532c124))
* **security:** probe upstream with HTTPSConnection to satisfy bandit B310 ([ee45484](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/ee454845d876ad559a2e7f898d76aa83e681f337))

## [2.0.1](https://github.com/AtaCanYmc/ForexFactoryScrapper/compare/v2.0.0...v2.0.1) (2026-11-15)


### Bug Fixes

* **security:** harden application defaults, headers, inputs, and container security ([d3d194c](https://github.com/AtaCanYmc/ForexFactoryScrapper/commit/d3d194c1d0b07124afe6f4e5443328d31d478553))
