import type { RowDataPacket } from "mysql2";

import { mysqlPool } from "../../config/database";

import { AppError } from "../../middleware/error.middleware";

export const offerService = {
  async getOffers(riderId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT
         id AS offer_id,
         order_id
       FROM rider_offers
       WHERE rider_id = ?
         AND status = 'PENDING'
         AND expires_at > NOW()
       ORDER BY created_at ASC`,
      [riderId]
    );

    return {
      offers: rows,
    };
  },

  async acceptOffer(
    riderId: string,
    offerId: string
  ) {
    const connection = await mysqlPool.getConnection();

    try {
      await connection.beginTransaction();

      // Read offer to discover the associated order.
      const [offerLookup] =
        await connection.execute<RowDataPacket[]>(
          `SELECT order_id
           FROM rider_offers
           WHERE id = ?
             AND rider_id = ?`,
          [offerId, riderId]
        );

      if (offerLookup.length === 0) {
        throw new AppError(
          404,
          "OFFER_NOT_FOUND",
          "Offer not found"
        );
      }

      const orderId = offerLookup[0].order_id;

      // Lock order first.
      const [orderRows] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id, status, rider_id
           FROM orders
           WHERE id = ?
           FOR UPDATE`,
          [orderId]
        );

      const order = orderRows[0];

      if (!order) {
        throw new AppError(
          404,
          "ORDER_NOT_FOUND",
          "Order not found"
        );
      }

      // Lock offer after order.
      const [offerRows] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id, rider_id, status, expires_at
           FROM rider_offers
           WHERE id = ?
           FOR UPDATE`,
          [offerId]
        );

      const offer = offerRows[0];

      if (
        !offer ||
        offer.rider_id !== riderId
      ) {
        throw new AppError(
          404,
          "OFFER_NOT_FOUND",
          "Offer not found"
        );
      }

      if (
        offer.status !== "PENDING" ||
        new Date(offer.expires_at).getTime() <= Date.now()
      ) {
        throw new AppError(
          409,
          "OFFER_EXPIRED",
          "This offer is no longer valid"
        );
      }

      if (
        order.status !== "READY" ||
        order.rider_id !== null
      ) {
        throw new AppError(
          409,
          "ORDER_ALREADY_ASSIGNED",
          "Order is not available for assignment"
        );
      }

      // Reserve rider capacity atomically.
      const [capacityResult] = await connection.execute(
        `UPDATE riders
         SET active_orders = active_orders + 1
         WHERE id = ?
           AND active_orders < capacity
           AND status = 'AVAILABLE'`,
        [riderId]
      );

      const result = capacityResult as {
        affectedRows: number;
      };

      if (result.affectedRows !== 1) {
        throw new AppError(
          409,
          "RIDER_UNAVAILABLE",
          "Rider has no available capacity"
        );
      }

      // Assign the rider to the order.
      await connection.execute(
        `UPDATE orders
         SET rider_id = ?
         WHERE id = ?
           AND rider_id IS NULL`,
        [riderId, orderId]
      );

      // Mark offer accepted.
      await connection.execute(
        `UPDATE rider_offers
         SET status = 'ACCEPTED'
         WHERE id = ?`,
        [offerId]
      );

      await connection.commit();

      return {
        order_id: orderId,
        rider_id: riderId,
        offer_id: offerId,
        status: "ACCEPTED",
      };

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      connection.release();
    }
  },
};
