import { redis } from "../../config/redis";

import { mysqlPool } from "../../config/database";

import type { RowDataPacket } from "mysql2";

import { trackingService } from "../tracking/tracking.service";

const GEO_KEY = "tomato:riders:locations";

// ========================================
// RIDER LOCATION SERVICE
// ========================================

export const riderLocationService = {

  // ======================================
  // 1. UPDATE RIDER LOCATION
  // ======================================

  async updateLocation(
    riderId: string,
    latitude: number,
    longitude: number
  ) {
    // Save rider coordinates in Redis GEO
    await redis.geoadd(
      GEO_KEY,
      longitude,
      latitude,
      riderId
    );

    // Update last-seen timestamp
    await redis.set(
      `tomato:rider:${riderId}:last_seen`,
      Date.now().toString(),
      "EX",
      120
    );

    // ====================================
    // FIND ACTIVE ORDERS FOR THIS RIDER
    // ====================================

    const [orders] =
      await mysqlPool.execute<RowDataPacket[]>(
        `SELECT
           id,
           status,
           delivery_latitude,
           delivery_longitude
         FROM orders
         WHERE rider_id = ?
           AND status IN ('READY', 'PICKED_UP')`,
        [riderId]
      );

    // ====================================
    // PUBLISH REAL-TIME TRACKING EVENTS
    // ====================================

    for (const order of orders) {
      const eta = trackingService.calculateEta(
        latitude,
        longitude,
        Number(order.delivery_latitude),
        Number(order.delivery_longitude)
      );

      await redis.publish(
        `tomato:order:${order.id}:tracking`,
        JSON.stringify({
          order_id: order.id,
          rider_id: riderId,
          latitude,
          longitude,
          status: order.status,
          ...eta,
          updated_at: new Date().toISOString(),
        })
      );
    }

    // Return updated rider location
    return {
      riderId,
      latitude,
      longitude,
      updatedAt: new Date().toISOString(),
    };
  },

  // ======================================
  // 2. CHECK IF RIDER IS ONLINE
  // ======================================

  async isOnline(riderId: string): Promise<boolean> {
    const lastSeen = await redis.get(
      `tomato:rider:${riderId}:last_seen`
    );

    if (!lastSeen) {
      return false;
    }

    return Date.now() - Number(lastSeen) < 60_000;
  },

  // ======================================
  // 3. FIND NEARBY ONLINE RIDERS
  // ======================================

  async findNearby(
    latitude: number,
    longitude: number,
    radiusKm = 5
  ): Promise<string[]> {
    const candidates = (await redis.geosearch(
      GEO_KEY,
      "FROMLONLAT",
      longitude,
      latitude,
      "BYRADIUS",
      radiusKm,
      "km",
      "ASC"
    )) as string[];

    const onlineRiders: string[] = [];

    for (const riderId of candidates) {
      if (await this.isOnline(riderId)) {
        onlineRiders.push(riderId);
      }
    }

    return onlineRiders;
  },
};