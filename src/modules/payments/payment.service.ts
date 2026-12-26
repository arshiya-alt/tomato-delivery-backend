import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";

import { mysqlPool } from "../../config/database";

import { AppError } from "../../middleware/error.middleware";

export interface PaymentSucceededEvent {
  id: string;
  type: "payment.succeeded";
  data: {
    order_id: string;
    amount: number;
  };
}

export const paymentService = {
  async processSucceededPayment(event: PaymentSucceededEvent) {
    const connection = await mysqlPool.getConnection();

    try {
      await connection.beginTransaction();

      // Lock the order before updating payment state.
      const [orders] = await connection.execute<RowDataPacket[]>(
        `SELECT id, total, payment_status
         FROM orders
         WHERE id = ?
         FOR UPDATE`,
        [event.data.order_id]
      );

      const order = orders[0];

      if (!order) {
        throw new AppError(
          404,
          "ORDER_NOT_FOUND",
          "Order not found"
        );
      }

      // Verify payment amount.
      if (
        Math.round(Number(order.total) * 100) !==
        Math.round(event.data.amount * 100)
      ) {
        throw new AppError(
          409,
          "PAYMENT_AMOUNT_MISMATCH",
          "Payment amount does not match order total"
        );
      }

      // Check whether the event has already been processed.
      const [existingEvents] =
        await connection.execute<RowDataPacket[]>(
          `SELECT provider_event_id, order_id, amount, status
           FROM payments
           WHERE provider_event_id = ?`,
          [event.id]
        );

      if (existingEvents.length > 0) {
        const existing = existingEvents[0];

        if (
          existing.order_id !== event.data.order_id ||
          Math.round(Number(existing.amount) * 100) !==
            Math.round(event.data.amount * 100) ||
          existing.status !== "SUCCEEDED"
        ) {
          throw new AppError(
            409,
            "PAYMENT_EVENT_CONFLICT",
            "Payment event ID was already used"
          );
        }

        await connection.commit();

        return {
          processed: false,
          duplicate: true,
        };
      }

      // Prevent another payment event from processing the same order.
      if (order.payment_status === "SUCCEEDED") {
        throw new AppError(
          409,
          "ORDER_ALREADY_PAID",
          "Order has already been paid"
        );
      }

      await connection.execute(
        `INSERT INTO payments (
          id,
          order_id,
          provider_event_id,
          amount,
          status
        )
        VALUES (?, ?, ?, ?, 'SUCCEEDED')`,
        [
          randomUUID(),
          event.data.order_id,
          event.id,
          event.data.amount.toFixed(2),
        ]
      );

      await connection.execute(
        `UPDATE orders
         SET payment_status = 'SUCCEEDED'
         WHERE id = ?`,
        [event.data.order_id]
      );

      await connection.commit();

      return {
        processed: true,
        duplicate: false,
      };

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      connection.release();
    }
  },
};
