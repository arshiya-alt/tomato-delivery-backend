import { randomUUID, createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2";

import { mysqlPool } from "../../config/database";
import { AppError } from "../../middleware/error.middleware";

import type { CreateOrderInput } from "./order.validation";
import { orderRepository } from "./order.repository";

import {
  canTransition,
  type OrderStatus,
} from "./order.state-machine";

import { enqueueDispatch } from "../../queues/dispatch.queue";
import { eventPublisher } from "../../events/event.publisher";

// ========================================
// DATABASE TYPES
// ========================================

type MenuRow = RowDataPacket & {
  id: string;
  restaurant_id: string;
  price: string;
  is_available: number;
};

type RestaurantRow = RowDataPacket & {
  id: string;
};

type OrderRow = RowDataPacket & {
  id: string;
  customer_id: string;
  restaurant_id: string;
  rider_id: string | null;
  status: OrderStatus;
  payment_status: string;
  total: string;
};

// ========================================
// IDEMPOTENCY REQUEST HASH
// ========================================

function createRequestHash(input: CreateOrderInput): string {
  const normalized = {
    restaurantId: input.restaurantId,
    deliveryLatitude: input.deliveryLatitude,
    deliveryLongitude: input.deliveryLongitude,

    items: input.items
      .map((item) => ({
        menuItemId: item.menuItemId,
        quantity: item.quantity,
      }))
      .sort((a, b) =>
        a.menuItemId.localeCompare(b.menuItemId)
      ),
  };

  return createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

// ========================================
// ORDER SERVICE
// ========================================

export const orderService = {
  // ======================================
  // 1. CREATE ORDER
  // ======================================

  async create(
    customerId: string,
    idempotencyKey: string,
    input: CreateOrderInput
  ) {
    const connection = await mysqlPool.getConnection();

    const requestHash = createRequestHash(input);

    const lockName =
      "tomato:order:" +
      createHash("sha256")
        .update(`${customerId}:${idempotencyKey}`)
        .digest("hex")
        .slice(0, 48);

    let lockAcquired = false;
    let transactionStarted = false;

    try {
      // Prevent concurrent requests with the same key.
      const [lockRows] =
        await connection.execute<RowDataPacket[]>(
          "SELECT GET_LOCK(?, 10) AS acquired",
          [lockName]
        );

      if (lockRows[0]?.acquired !== 1) {
        throw new AppError(
          409,
          "REQUEST_IN_PROGRESS",
          "Another request with this key is being processed"
        );
      }

      lockAcquired = true;

      await connection.beginTransaction();
      transactionStarted = true;

      // Check whether this request was already processed.
      const existingKey =
        await orderRepository.findIdempotencyKey(
          connection,
          customerId,
          idempotencyKey
        );

      if (existingKey) {
        if (existingKey.request_hash !== requestHash) {
          throw new AppError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This key was used with different order data"
          );
        }

        const existingOrder =
          await orderRepository.findByIdForUpdate(
            connection,
            existingKey.order_id
          );

        if (!existingOrder) {
          throw new AppError(
            500,
            "ORDER_DATA_ERROR",
            "Original order could not be found"
          );
        }

        await connection.commit();
        transactionStarted = false;

        return {
          id: existingOrder.id,
          status: existingOrder.status,
          total: Number(existingOrder.total),
        };
      }

      // Verify restaurant exists.
      const [restaurantRows] =
        await connection.execute<RestaurantRow[]>(
          `SELECT id
           FROM restaurants
           WHERE id = ?`,
          [input.restaurantId]
        );

      if (restaurantRows.length === 0) {
        throw new AppError(
          404,
          "RESTAURANT_NOT_FOUND",
          "Restaurant not found"
        );
      }

      // Combine duplicate menu items.
      const quantities = new Map<string, number>();

      for (const item of input.items) {
        const current =
          quantities.get(item.menuItemId) ?? 0;

        const next = current + item.quantity;

        if (
          !Number.isSafeInteger(next) ||
          next > 1000
        ) {
          throw new AppError(
            400,
            "INVALID_QUANTITY",
            "Order item quantity is too large"
          );
        }

        quantities.set(item.menuItemId, next);
      }

      const orderItems: Array<{
        menuItemId: string;
        quantity: number;
        price: string;
      }> = [];

      let totalCents = 0;

      // Calculate total from trusted MySQL menu prices.
      for (const [menuItemId, quantity] of quantities) {
        const [menuRows] =
          await connection.execute<MenuRow[]>(
            `SELECT
               id,
               restaurant_id,
               price,
               is_available
             FROM menu_items
             WHERE id = ?`,
            [menuItemId]
          );

        const menuItem = menuRows[0];

        if (
          !menuItem ||
          menuItem.restaurant_id !== input.restaurantId
        ) {
          throw new AppError(
            400,
            "INVALID_MENU_ITEM",
            "Menu item does not belong to this restaurant"
          );
        }

        if (!menuItem.is_available) {
          throw new AppError(
            409,
            "ITEM_UNAVAILABLE",
            "A selected menu item is unavailable"
          );
        }

        const priceCents = Math.round(
          Number(menuItem.price) * 100
        );

        if (
          !Number.isSafeInteger(priceCents) ||
          priceCents <= 0
        ) {
          throw new AppError(
            500,
            "INVALID_MENU_PRICE",
            "Stored menu price is invalid"
          );
        }

        totalCents += priceCents * quantity;

        if (!Number.isSafeInteger(totalCents)) {
          throw new AppError(
            400,
            "ORDER_TOTAL_TOO_LARGE",
            "Order total exceeds the supported range"
          );
        }

        orderItems.push({
          menuItemId,
          quantity,
          price: (priceCents / 100).toFixed(2),
        });
      }

      const orderId = randomUUID();
      const total = (totalCents / 100).toFixed(2);

      // Insert order.
      await connection.execute(
        `INSERT INTO orders (
          id,
          customer_id,
          restaurant_id,
          status,
          total,
          delivery_latitude,
          delivery_longitude
        )
        VALUES (?, ?, ?, 'PLACED', ?, ?, ?)`,
        [
          orderId,
          customerId,
          input.restaurantId,
          total,
          input.deliveryLatitude.toFixed(7),
          input.deliveryLongitude.toFixed(7),
        ]
      );

      // Insert order items.
      for (const item of orderItems) {
        await connection.execute(
          `INSERT INTO order_items (
            id,
            order_id,
            menu_item_id,
            quantity,
            price
          )
          VALUES (?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            orderId,
            item.menuItemId,
            item.quantity,
            item.price,
          ]
        );
      }

      // Save idempotency key in the same transaction.
      await connection.execute(
        `INSERT INTO idempotency_keys (
          id,
          user_id,
          \`key\`,
          request_hash,
          order_id
        )
        VALUES (?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          customerId,
          idempotencyKey,
          requestHash,
          orderId,
        ]
      );

      await connection.commit();
      transactionStarted = false;

      return {
        id: orderId,
        status: "PLACED",
        total: Number(total),
      };

    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
      }

      throw error;

    } finally {
      if (lockAcquired) {
        try {
          await connection.execute(
            "SELECT RELEASE_LOCK(?)",
            [lockName]
          );

          connection.release();

        } catch (error) {
          connection.destroy();
          console.error(
            "Failed to release idempotency lock:",
            error
          );
        }
      } else {
        connection.release();
      }
    }
  },

  // ======================================
  // 2. GET ORDER BY ID
  // ======================================

  async getById(orderId: string) {
    const order = await orderRepository.findById(orderId);

    if (!order) {
      throw new AppError(
        404,
        "ORDER_NOT_FOUND",
        "Order not found"
      );
    }

    return order;
  },

  // ======================================
  // 3. UPDATE ORDER STATUS
  // ======================================

  async updateStatus(
    orderId: string,
    userId: string,
    role: string,
    nextStatus: OrderStatus
  ) {
    const connection = await mysqlPool.getConnection();

    let transactionStarted = false;

    let updatedOrder: {
      id: string;
      status: OrderStatus;
      total: number;
    };

    let assignedRiderId: string | null = null;

    try {
      await connection.beginTransaction();
      transactionStarted = true;

      // Lock order row.
      const [rows] =
        await connection.execute<OrderRow[]>(
          `SELECT *
           FROM orders
           WHERE id = ?
           FOR UPDATE`,
          [orderId]
        );

      const order = rows[0];

      if (!order) {
        throw new AppError(
          404,
          "ORDER_NOT_FOUND",
          "Order not found"
        );
      }

      // Check legal state transition.
      if (!canTransition(order.status, nextStatus)) {
        throw new AppError(
          409,
          "INVALID_ORDER_TRANSITION",
          "This order status transition is not allowed"
        );
      }

      // Restaurant controls ACCEPTED and READY.
      if (
        nextStatus === "ACCEPTED" ||
        nextStatus === "READY"
      ) {
        const [restaurantRows] =
          await connection.execute<RowDataPacket[]>(
            `SELECT owner_id
             FROM restaurants
             WHERE id = ?`,
            [order.restaurant_id]
          );

        if (
          role !== "RESTAURANT" ||
          restaurantRows[0]?.owner_id !== userId
        ) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Only the restaurant owner can update this status"
          );
        }
      }

      // Payment must succeed before acceptance.
      if (
        nextStatus === "ACCEPTED" &&
        order.payment_status !== "SUCCEEDED"
      ) {
        throw new AppError(
          409,
          "PAYMENT_REQUIRED",
          "Payment must succeed before acceptance"
        );
      }

      // Assigned rider controls pickup and delivery.
      if (
        nextStatus === "PICKED_UP" ||
        nextStatus === "DELIVERED"
      ) {
        if (role !== "RIDER") {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Rider authentication required"
          );
        }

        if (!order.rider_id) {
          throw new AppError(
            409,
            "RIDER_NOT_ASSIGNED",
            "No rider is assigned to this order"
          );
        }

        // Resolve rider profile from authenticated user.
        const [riderRows] =
          await connection.execute<RowDataPacket[]>(
            `SELECT id
             FROM riders
             WHERE user_id = ?`,
            [userId]
          );

        if (
          riderRows.length === 0 ||
          riderRows[0].id !== order.rider_id
        ) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Only the assigned rider can update this status"
          );
        }
      }

      // Customer or admin can cancel before pickup.
      if (nextStatus === "CANCELLED") {
        if (
          role !== "ADMIN" &&
          order.customer_id !== userId
        ) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "You cannot cancel this order"
          );
        }
      }

      assignedRiderId = order.rider_id;

      // Release capacity on delivery or cancellation.
      if (
        (nextStatus === "DELIVERED" ||
          nextStatus === "CANCELLED") &&
        assignedRiderId
      ) {
        const [capacityResult] =
          await connection.execute(
            `UPDATE riders
             SET active_orders = active_orders - 1
             WHERE id = ?
               AND active_orders > 0`,
            [assignedRiderId]
          );

        const result = capacityResult as {
          affectedRows: number;
        };

        if (result.affectedRows !== 1) {
          throw new AppError(
            409,
            "RIDER_CAPACITY_INCONSISTENT",
            "Rider capacity could not be released"
          );
        }
      }

      // Update order status.
      await connection.execute(
        `UPDATE orders
         SET status = ?
         WHERE id = ?`,
        [nextStatus, orderId]
      );

      updatedOrder = {
        id: orderId,
        status: nextStatus,
        total: Number(order.total),
      };

      await connection.commit();
      transactionStarted = false;

    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
      }

      throw error;

    } finally {
      connection.release();
    }

    // Publish status after successful commit.
    // Do not roll back a committed transaction
    // if Redis publishing fails.
    try {
      await eventPublisher.publishOrderStatus(
        orderId,
        nextStatus,
        assignedRiderId
      );
    } catch (error) {
      console.error(
        "Failed to publish order status event:",
        error
      );
    }

    // Queue dispatch asynchronously when READY.
    if (nextStatus === "READY") {
      try {
        await enqueueDispatch(orderId);
      } catch (error) {
        console.error(
          "Failed to enqueue dispatch:",
          error
        );

        // TODO: Replace with transactional outbox
        // and retry reconciliation.
      }
    }

    return updatedOrder;
  },
};
