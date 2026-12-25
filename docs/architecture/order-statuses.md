# Order statuses

The order row is the source of truth. The API appends a timestamped event on each change, including the original purchase. Both the receipt and the guest’s Orders page show current status.

| Before cancellation                                                                | After cancellation                                                                      |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| <img src="../order-placed.png" alt="Placed receipt and cancel action" width="260"> | <img src="../order-cancelled.png" alt="Cancelled receipt with both events" width="260"> |

```mermaid
stateDiagram-v2
  [*] --> PLACED: Checkout commits
  PLACED --> PROCESSING: Operator starts fulfilment
  PROCESSING --> COMPLETED: Operator completes
  PLACED --> CANCELLED: Owner or operator cancels
  PROCESSING --> CANCELLED: Operator cancels
  CANCELLED --> [*]
  COMPLETED --> [*]
```

| Current state | Guest action                       | Operator targets        | Inventory effect            |
| ------------- | ---------------------------------- | ----------------------- | --------------------------- |
| PLACED        | Cancel own order                   | PROCESSING or CANCELLED | Cancellation restores stock |
| PROCESSING    | View receipt                       | COMPLETED or CANCELLED  | Cancellation restores stock |
| COMPLETED     | View receipt                       | Terminal                | No change                   |
| CANCELLED     | View receipt or retry cancellation | Terminal                | No further change           |

An identical target returns `200` with the current receipt, with no extra event or inventory change. Skipping a step, going backwards or changing a terminal state returns `409 STATUS_CONFLICT`. A guest cannot advance fulfilment. See the [order API](../api/order-api.md) and [concurrent cancellation sequence](sequence-diagrams.md#concurrent-cancellation).

## Why inventory is restored once

1. Lock the order using `FOR UPDATE OF o` and check the guest's cart when applicable.
2. Check the locked status. If already cancelled, return the receipt.
3. Update the status and insert the event. The primary key permits at most one cancellation event per order.
4. Lock the products in ascending UUID order. Increment stock using quantities in `order_items`. A product that was retired after checkout remains inactive.
5. Verify the affected row count and commit. Any exception rolls back the status, event and inventory changes.

A completed purchase and a cancellation cannot both win a race on the same processing order. The second operation observes the first commit, then returns a conflict.
