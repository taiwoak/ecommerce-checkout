# High-Level Architecture

The same origin serves the shop and the API. In development Vite proxies `/api`. In Compose Nginx serves the production build and proxies the same path.

```mermaid
flowchart LR
  Customer["Guest browser"] --> Web["React + TanStack Query"]
  Web --> Saved[("Saved product SKUs in local storage")]
  Web --> Proxy["Vite or Nginx"]
  Proxy -->|"REST /api/v1"| API["Express + Zod"]
  Tools["Postman or Swagger UI"] --> API
  subgraph Application
    API --> Products["Products"]
    API --> Cart["Guest cart"]
    API --> Orders["Orders"]
    Cart --> Pricing["Pricing and availability"]
    Orders --> Pricing
    Orders --> Inventory["Inventory"]
  end
  Products --> Data["Prisma and bound SQL"]
  Cart --> Data
  Inventory --> Data
  Orders --> Data
  Data --> DB[("PostgreSQL 17")]
  Setup["Migration and seed job"] --> DB
```

| Boundary   | Responsibility                                                                         |
| ---------- | -------------------------------------------------------------------------------------- |
| Browser    | Search, filter, render current totals, collect contact and delivery details            |
| HTTP       | Validate JSON, extract guest cookie, translate application errors, expose the contract |
| Cart       | Serialize guest edits and return current line totals                                   |
| Pricing    | Calculate USD cents and bind a quote to a revision, prices and quantities              |
| Orders     | Coordinate retries, locked stock checks, snapshots and cart clearing                   |
| Inventory  | Lock shared product rows in a stable order and deduct stock in one statement           |
| PostgreSQL | Enforce keys, constraints and atomic writes                                            |

The guest presents an opaque cookie. All reads of a receipt include the owning cart in the database predicate. Email and delivery details stay off the receipt response.

See [the sequence diagrams](sequence-diagrams.md) for the transaction boundaries and [the schema](../data-model/schema-design.md) for indexes.
