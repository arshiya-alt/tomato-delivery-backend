import type { RowDataPacket } from "mysql2";

import { mysqlPool } from "../../config/database";

import { AppError } from "../../middleware/error.middleware";

import {
  calculateDistanceKm,
  calculateEtaMinutes,
} from "../../utils/distance";

export const trackingService = {
  async getOrderForTracking(
    orderId: string,
    customerId: string
  ) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT
         id,
         customer_id,
         rider_id,
         status,
         delivery_latitude,
         delivery_longitude
       FROM orders
       WHERE id = ?`,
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

    if (order.customer_id !== customerId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You cannot track this order"
      );
    }

    return order;
  },

  calculateEta(
    riderLat: number,
    riderLng: number,
    deliveryLat: number,
    deliveryLng: number
  ) {
    const distance = calculateDistanceKm(
      riderLat,
      riderLng,
      deliveryLat,
      deliveryLng
    );

    return {
      distance_km: Number(distance.toFixed(2)),
      eta_minutes: calculateEtaMinutes(distance),
    };
  },
};
