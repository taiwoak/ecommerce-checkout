# Operations and monitoring

## Local setup

Guest checkout, history and cancellation run without setup keys. The operator and metrics endpoints deny access until keys are configured. Use Docker Compose 2.24 or newer and Node.js 22 to enable the optional tools.

```sh
npm run ops:setup
docker compose --profile monitoring up -d --build
```

The setup command generates two independent random tokens and preserves them on repeat runs. No package install is required for the script. The API reads `backend/.env.ops`. The collector gets only the read-only key through `monitoring/.env.token`. Both files are ignored by Git and Docker builds. Keep them private and never export a populated Postman environment.

| Key                | Scope                                     |
| ------------------ | ----------------------------------------- |
| `OPERATIONS_TOKEN` | Advance or cancel orders and read metrics |
| `METRICS_TOKEN`    | Read metrics only                         |

In [Swagger](http://localhost:3000/api/docs/) choose **Authorize** and paste the operations token value without a prefix. For scripted requests send `Authorization: Bearer <token>`. Use a local value in [Postman](postman/README.md). Do not put an operator secret in the storefront. When running the API via npm, restart it after generating keys. Compose uses the optional env file for the API only.

## Health and incident checks

| Endpoint                                             | Purpose                                                        |
| ---------------------------------------------------- | -------------------------------------------------------------- |
| [Liveness](http://localhost:3000/api/v1/health/live) | The HTTP process can answer                                    |
| [Readiness](http://localhost:3000/api/v1/health)     | PostgreSQL answers a simple query. On failure this returns 503 |
| `GET /api/v1/metrics`                                | Authenticated Prometheus text exposition                       |

Compose polls readiness every four seconds. The database gauge records the latest probe. When running outside Compose, configure an external readiness poll to update that gauge. HTTP logs include timestamp, request ID, method, route template, status, error code when present and elapsed milliseconds. The access logger omits request bodies, cookies, authorization headers, query strings and raw resource IDs.

```sh
docker compose --profile monitoring ps
docker compose logs --tail 100 api
docker compose --profile monitoring logs --tail 50 prometheus
```

If an order response is lost, use guest receipt recovery before submitting another purchase. If cancellation fails, inspect the receipt and use the same cancellation endpoint again. The database transaction keeps stock and status together.

## Signals

Open [Prometheus](http://localhost:9090/), [targets](http://localhost:9090/targets) and [alerts](http://localhost:9090/alerts). The optional collector scrapes every ten seconds. Try these queries in the expression browser.

| Question                                                            | PromQL                                                                                           |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Can Prometheus reach the API?                                       | `up{job="checkout"}`                                                                             |
| Has PostgreSQL passed its latest check?                             | `checkout_database_ready`                                                                        |
| How many purchases, cancellations, replays and recoveries occurred? | `sum by (event) (checkout_order_events_total)`                                                   |
| Which endpoints returned conflicts?                                 | `sum by (route) (increase(checkout_http_requests_total{status="409"}[5m]))`                      |
| What is the 95th percentile response time per route?                | `histogram_quantile(0.95, sum by (le, route) (rate(checkout_http_duration_seconds_bucket[5m])))` |

The [rules](../monitoring/alerts.yml) flag an unreachable scrape target, failed database readiness and repeated server errors. They appear inside Prometheus. No external notification channel is configured. Logs and counters support investigation. The PostgreSQL status history remains the durable record of order transitions.

Stop all services with `docker compose --profile monitoring down`. This keeps the database and monitoring volumes.
