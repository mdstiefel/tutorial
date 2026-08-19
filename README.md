# tutorial

R tutorial

## JavaScript order workflow

`js/orderWorkflow.js` is a small, dependency-free order processor. The mermaid diagrams below describe its modules, classes, states, and control flow.

Run the demo:

```bash
node js/orderWorkflow.js
```

### Module overview

```mermaid
flowchart LR
  Demo["demo()"] --> Processor[OrderProcessor]
  Processor --> Inventory[InventoryService]
  Processor --> Payments[PaymentService]
  Processor --> Shipping[ShippingService]
  Processor --> Order[Order]
```

### Classes

```mermaid
classDiagram
  class OrderStatus {
    <<enumeration>>
    PENDING
    PAID
    PACKED
    SHIPPED
    DELIVERED
    CANCELLED
  }

  class Order {
    id
    sku
    quantity
    email
    status
    transactionId
    trackingNumber
    failureReason
  }

  class InventoryService {
    stock
    reserve(sku, quantity)
    release(sku, quantity)
  }

  class PaymentService {
    declineSkus
    charge(order)
    refund(order)
  }

  class ShippingService {
    ship(order)
  }

  class OrderProcessor {
    inventory
    payments
    shipping
    process(order)
    cancel(order, reason)
  }

  OrderProcessor --> InventoryService : inventory
  OrderProcessor --> PaymentService : payments
  OrderProcessor --> ShippingService : shipping
  OrderProcessor --> Order : process()
  Order --> OrderStatus : status
```

### Order status machine

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> paid : charge succeeds
  pending --> cancelled : reserve fails or payment declined
  paid --> packed : packing complete
  packed --> shipped : ship()
  shipped --> delivered : delivery complete
  cancelled --> [*]
  delivered --> [*]
```

### Successful checkout sequence

```mermaid
sequenceDiagram
  participant Demo
  participant Processor as OrderProcessor
  participant Inventory as InventoryService
  participant Payments as PaymentService
  participant Shipping as ShippingService
  participant Order

  Demo->>Processor: process(order)
  Processor->>Inventory: reserve(sku, quantity)
  Inventory-->>Processor: ok
  Processor->>Payments: charge(order)
  Payments-->>Processor: transactionId
  Processor->>Order: status = paid, then packed
  Processor->>Shipping: ship(order)
  Shipping-->>Processor: trackingNumber
  Processor->>Order: status = shipped, then delivered
  Processor-->>Demo: ok, order
```

### `process()` control flow

```mermaid
flowchart TD
  Start([process order]) --> Reserve[inventory.reserve]
  Reserve --> StockOk{stock available?}
  StockOk -->|no| CancelStock[cancel: insufficient stock]
  StockOk -->|yes| Charge[payments.charge]
  Charge --> PaidOk{charge succeeded?}
  PaidOk -->|no| Release[inventory.release]
  Release --> CancelPay[cancel: payment declined]
  PaidOk -->|yes| MarkPaid[status = paid]
  MarkPaid --> MarkPacked[status = packed]
  MarkPacked --> Ship[shipping.ship]
  Ship --> MarkShipped[status = shipped]
  MarkShipped --> MarkDelivered[status = delivered]
  MarkDelivered --> Success([return ok])
  CancelStock --> Fail([return not ok])
  CancelPay --> Fail
```
