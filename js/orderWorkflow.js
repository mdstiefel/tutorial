/**
 * Small order-processing workflow used as the subject of the mermaid diagrams
 * in README.md. No external dependencies; run with `node js/orderWorkflow.js`.
 */

const OrderStatus = Object.freeze({
  PENDING: "pending",
  PAID: "paid",
  PACKED: "packed",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
});

class InventoryService {
  constructor(stock) {
    this.stock = { ...stock };
  }

  reserve(sku, quantity) {
    const available = this.stock[sku] ?? 0;
    if (available < quantity) {
      return { ok: false, reason: `insufficient stock for ${sku}` };
    }
    this.stock[sku] = available - quantity;
    return { ok: true };
  }

  release(sku, quantity) {
    this.stock[sku] = (this.stock[sku] ?? 0) + quantity;
  }
}

class PaymentService {
  constructor({ declineSkus = [] } = {}) {
    this.declineSkus = new Set(declineSkus);
  }

  charge(order) {
    if (this.declineSkus.has(order.sku)) {
      return { ok: false, reason: "payment declined" };
    }
    return { ok: true, transactionId: `txn_${order.id}` };
  }

  refund(order) {
    return { ok: true, refundId: `rf_${order.id}` };
  }
}

class ShippingService {
  ship(order) {
    return { ok: true, trackingNumber: `trk_${order.id}` };
  }
}

class Order {
  constructor({ id, sku, quantity, email }) {
    this.id = id;
    this.sku = sku;
    this.quantity = quantity;
    this.email = email;
    this.status = OrderStatus.PENDING;
    this.transactionId = null;
    this.trackingNumber = null;
    this.failureReason = null;
  }
}

class OrderProcessor {
  constructor({ inventory, payments, shipping }) {
    this.inventory = inventory;
    this.payments = payments;
    this.shipping = shipping;
  }

  process(order) {
    const reserved = this.inventory.reserve(order.sku, order.quantity);
    if (!reserved.ok) {
      return this.cancel(order, reserved.reason);
    }

    const charged = this.payments.charge(order);
    if (!charged.ok) {
      this.inventory.release(order.sku, order.quantity);
      return this.cancel(order, charged.reason);
    }

    order.transactionId = charged.transactionId;
    order.status = OrderStatus.PAID;

    order.status = OrderStatus.PACKED;

    const shipped = this.shipping.ship(order);
    order.trackingNumber = shipped.trackingNumber;
    order.status = OrderStatus.SHIPPED;
    order.status = OrderStatus.DELIVERED;

    return { ok: true, order };
  }

  cancel(order, reason) {
    if (order.transactionId) {
      this.payments.refund(order);
    }
    order.status = OrderStatus.CANCELLED;
    order.failureReason = reason;
    return { ok: false, order };
  }
}

function demo() {
  const processor = new OrderProcessor({
    inventory: new InventoryService({ WIDGET: 2, DECLINED: 1 }),
    payments: new PaymentService({ declineSkus: ["DECLINED"] }),
    shipping: new ShippingService(),
  });

  const success = processor.process(
    new Order({ id: "o1", sku: "WIDGET", quantity: 1, email: "a@example.com" })
  );
  const outOfStock = processor.process(
    new Order({ id: "o2", sku: "WIDGET", quantity: 5, email: "b@example.com" })
  );
  const declined = processor.process(
    new Order({ id: "o3", sku: "DECLINED", quantity: 1, email: "c@example.com" })
  );

  return [success, outOfStock, declined].map((result) => ({
    ok: result.ok,
    id: result.order.id,
    status: result.order.status,
    reason: result.order.failureReason,
  }));
}

if (require.main === module) {
  console.log(JSON.stringify(demo(), null, 2));
}

module.exports = {
  OrderStatus,
  InventoryService,
  PaymentService,
  ShippingService,
  Order,
  OrderProcessor,
  demo,
};
