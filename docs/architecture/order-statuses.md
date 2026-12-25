# Order statuses

A committed checkout creates a `PLACED` order. Validation failures leave no order. The database enum reserves three additional values for a future fulfilment service. Only the first transition runs in this build.

```mermaid
stateDiagram-v2
  [*] --> PLACED: checkout commits
  PLACED --> PROCESSING: future fulfilment
  PROCESSING --> COMPLETED: future delivery
  PLACED --> CANCELLED: future cancellation
  PROCESSING --> CANCELLED: future cancellation
  CANCELLED --> [*]
  COMPLETED --> [*]
```

There is no public endpoint that lets a guest mark an order as shipped, completed or cancelled. A future cancellation should lock the order, validate its previous status and restore inventory once in the same transaction.
