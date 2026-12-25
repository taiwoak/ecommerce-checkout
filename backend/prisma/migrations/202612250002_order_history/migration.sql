-- One event per order and status. Terminal states cannot be entered twice.
CREATE TABLE order_status_events (
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
  status "OrderStatus" NOT NULL,
  actor text NOT NULL CHECK (actor IN ('GUEST', 'OPERATOR', 'SYSTEM')),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (order_id, status)
);

-- Retain existing receipts across upgrades. Preserve the original timestamps.
INSERT INTO order_status_events (order_id, status, actor, occurred_at)
SELECT id, 'PLACED', 'GUEST', created_at FROM orders;
INSERT INTO order_status_events (order_id, status, actor, occurred_at)
SELECT id, status, 'SYSTEM', updated_at FROM orders WHERE status <> 'PLACED';
