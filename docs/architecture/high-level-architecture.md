# High-Level Architecture

The same origin serves the shop and the API. In development Vite proxies `/api`. In Compose Nginx serves the production build and proxies the same path.

```mermaid
flowchart LR
  Customer["Guest browser"] --> Web["React + TanStack Query"]
  Web --> Saved[("Saved SKUs, pending UUID and quote")]
  Web --> Proxy["Vite or Nginx"]
  Proxy -->|"REST /api/v1"| API["Express + Zod"]
  Tools["Postman or Swagger UI"] --> API
  Operator["Fulfilment operator"] -->|"Bearer token"| API
  Monitor["Prometheus"] -->|"Read-only metrics token"| API
  Monitor --> Rules["Availability and server error alerts"]
  subgraph Application
    API --> Products["Products"]
    API --> Cart["Guest cart"]
    API --> Orders["Orders"]
    Cart --> Pricing["Pricing and availability"]
    Orders --> Pricing
    Orders --> Inventory["Inventory"]
    Orders --> Lifecycle["Status transitions and history"]
    Lifecycle --> Inventory
  end
  Products --> Data["Prisma and bound SQL"]
  Cart --> Data
  Inventory --> Data
  Orders --> Data
  Data --> DB[("PostgreSQL 17")]
  Setup["Migration and seed job"] --> DB
```

| Boundary   | Responsibility                                                                          |
| ---------- | --------------------------------------------------------------------------------------- |
| Browser    | Search, filter, render current totals, collect contact and delivery details             |
| HTTP       | Validate JSON, extract guest cookie, translate application errors, expose the contract  |
| Cart       | Serialize guest edits and return current line totals                                    |
| Pricing    | Calculate USD cents and bind a quote to a revision, prices and quantities               |
| Orders     | Coordinate purchase, recovery, cancellation and fulfilment                              |
| Inventory  | Lock shared product rows in a stable order and deduct or restore stock in one statement |
| PostgreSQL | Enforce keys, constraints and atomic writes                                             |

The guest presents an opaque cookie. All guest reads of a receipt include the owning cart in the database predicate. Email and delivery details stay off the receipt response.

See [the sequence diagrams](sequence-diagrams.md) for the transaction boundaries and [the schema](../data-model/schema-design.md) for indexes.
