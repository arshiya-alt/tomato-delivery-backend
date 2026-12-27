import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";

import { mysqlPool } from "../../config/database";

export const dispatchRepository = {

  // ========================================
  // 1. FIND READY ORDER
  // ========================================

  async findReadyOrder(orderId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT o.id, o.status, o.rider_id,
              r.latitude, r.longitude
       FROM orders o
       JOIN restaurants r ON r.id = o.restaurant_id
       WHERE o.id = ?`,
      [orderId]
    );

    return rows[0] ?? null;
  },

  // ========================================
  // 2. FIND AVAILABLE RIDER
  // ========================================

  async findAvailableRider(riderId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT id, capacity, active_orders, status
       FROM riders
       WHERE id = ?
         AND status = 'AVAILABLE'
         AND active_orders < capacity`,
      [riderId]
    );

    return rows[0] ?? null;
  },

  // ========================================
  // 3. CHECK PREVIOUS OFFER
  // ========================================

  async hasPreviousOffer(
    orderId: string,
    riderId: string
  ): Promise<boolean> {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT id
       FROM rider_offers
       WHERE order_id = ?
         AND rider_id = ?
       LIMIT 1`,
      [orderId, riderId]
    );

    return rows.length > 0;
  },

  // ========================================
  // 4. CREATE RIDER OFFER
  // ========================================

  async createOffer(orderId: string, riderId: string) {
    const connection = await mysqlPool.getConnection();

    try {
      await connection.beginTransaction();

      // Lock the order
      const [orders] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id, status, rider_id
           FROM orders
           WHERE id = ?
           FOR UPDATE`,
          [orderId]
        );

      const order = orders[0];

      if (
        !order ||
        order.status !== "READY" ||
        order.rider_id !== null
      ) {
        await connection.rollback();
        return null;
      }

      // Check for an existing pending offer
      const [existing] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id
           FROM rider_offers
           WHERE order_id = ?
             AND status = 'PENDING'
           FOR UPDATE`,
          [orderId]
        );

      if (existing.length > 0) {
        await connection.rollback();
        return null;
      }

      // Lock the rider
      const [riders] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id, capacity, active_orders, status
           FROM riders
           WHERE id = ?
           FOR UPDATE`,
          [riderId]
        );

      const rider = riders[0];

      if (
        !rider ||
        rider.status !== "AVAILABLE" ||
        rider.active_orders >= rider.capacity
      ) {
        await connection.rollback();
        return null;
      }

      // Prevent offering the same order to the same rider twice
      const [previousOffers] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id
           FROM rider_offers
           WHERE order_id = ?
             AND rider_id = ?
           LIMIT 1`,
          [orderId, riderId]
        );

      if (previousOffers.length > 0) {
        await connection.rollback();
        return null;
      }

      // Create the offer
      const offerId = randomUUID();

      await connection.execute(
        `INSERT INTO rider_offers (
          id,
          order_id,
          rider_id,
          status,
          expires_at
        )
        VALUES (
          ?, ?, ?, 'PENDING',
          DATE_ADD(NOW(), INTERVAL 30 SECOND)
        )`,
        [offerId, orderId, riderId]
      );

      await connection.commit();

      return {
        offerId,
        orderId,
        riderId,
      };

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      connection.release();
    }
  },
};
