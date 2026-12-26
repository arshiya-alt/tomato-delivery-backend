import { enqueueDispatch } from "../../queues/dispatch.queue";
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

// ========================================
// TYPES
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
        .update(customerId + ":" + idempotencyKey)
        .digest("hex")
        .slice(0, 48);

    let lockAcquired = false;

    try {
      // Prevent concurrent requests with the same key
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

      // Check existing idempotency key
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

        return {
          id: existingOrder.id,
          status: existingOrder.status,
          total: Number(existingOrder.total),
        };
      }

      // Verify restaurant
      const [restaurantRows] =
        await connection.execute<RestaurantRow[]>(
          "SELECT id FROM restaurants WHERE id = ?",
          [input.restaurantId]
        );

      if (restaurantRows.length === 0) {
        throw new AppError(
          404,
          "RESTAURANT_NOT_FOUND",
          "Restaurant not found"
        );
      }

      // Combine duplicate menu items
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

      // Calculate total using trusted menu prices
      for (const [menuItemId, quantity] of quantities) {
        const [menuRows] =
          await connection.execute<MenuRow[]>(
            `SELECT id, restaurant_id, price, is_available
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

      // Insert order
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

      // Insert order items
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

      // Save idempotency key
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

      return {
        id: orderId,
        status: "PLACED",
        total: Number(total),
      };

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      if (lockAcquired) {
        try {
          await connection.execute(
            "SELECT RELEASE_LOCK(?)",
            [lockName]
          );
        } catch (error) {
          connection.destroy();
          throw error;
        }
      }

      connection.release();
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

    try {
      await connection.beginTransaction();

      // Lock order row
      const [rows] =
        await connection.execute<RowDataPacket[]>(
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

      // Validate state transition
      if (
        !canTransition(
          order.status as OrderStatus,
          nextStatus
        )
      ) {
        throw new AppError(
          409,
          "INVALID_ORDER_TRANSITION",
          "This order status transition is not allowed"
        );
      }

      // Restaurant controls ACCEPTED and READY
      if (
        ["ACCEPTED", "READY"].includes(nextStatus)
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

      // Payment must succeed before acceptance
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

      // Assigned rider controls pickup and delivery
      if (
        ["PICKED_UP", "DELIVERED"].includes(nextStatus)
      ) {
        if (
          role !== "RIDER" ||
          order.rider_id !== userId
        ) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Only the assigned rider can update this status"
          );
        }
      }

      // Customer or admin can cancel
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

      // Update order status
      await connection.execute(
        `UPDATE orders
         SET status = ?
         WHERE id = ?`,
        [nextStatus, orderId]
      );

      await connection.commit();

      if (nextStatus==="READY"){
        await enqueueDispatch(orderId);
      }

      return {
        id: orderId,
        status: nextStatus,
        total: Number(order.total),
      };

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      connection.release();
    }
  },
};