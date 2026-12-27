
import { mysqlPool } from "../../config/database";
import type { RowDataPacket } from "mysql2";
import { redis } from "../../config/redis";
export const supportRepository = {
    // Get latest rider GPS location from Redis
async findRiderLocation(riderId: string) {
  const coordinates = await redis.geopos(
    "tomato:riders:locations",
    riderId
  );

  const lastSeen = await redis.get(
    `tomato:rider:${riderId}:last_seen`
  );

  const location = coordinates[0];

  if (!location || !lastSeen) {
    return {
      available: false,
      message: "Rider location is currently unavailable",
    };
  }

  const longitude = Number(location[0]);
  const latitude = Number(location[1]);
  const lastSeenTime = Number(lastSeen);

  return {
    available: true,
    latitude,
    longitude,
    online: Date.now() - lastSeenTime < 60_000,
    lastUpdatedAt: new Date(lastSeenTime).toISOString(),
  };
},
  // Get an order only if it belongs to the authenticated customer
  async findCustomerOrder(orderId: string, customerId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `
      SELECT
        o.id,
        o.status,
        o.payment_status,
        o.total,
        o.created_at,
        o.updated_at,
        o.rider_id,
        r.name AS restaurant_name
      FROM orders o
      JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.id = ? AND o.customer_id = ?
      LIMIT 1
      `,
      [orderId, customerId]
    );

    return rows.length > 0 ? rows[0] : null;
  },

  // Get payment information for a verified customer order
  async findOrderPayment(orderId: string, customerId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `
      SELECT
        p.id,
        p.amount,
        p.status,
        p.created_at
      FROM payments p
      INNER JOIN orders o ON o.id = p.order_id
      WHERE o.id = ? AND o.customer_id = ?
      ORDER BY p.created_at DESC
      LIMIT 5
      `,
      [orderId, customerId]
    );

    return rows;
  },

  // Get rider operational information for a verified customer order
  async findOrderRider(orderId: string, customerId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `
      SELECT
        r.id,
        r.status,
        r.capacity,
        r.active_orders
      FROM orders o
      INNER JOIN riders r ON r.id = o.rider_id
      WHERE o.id = ? AND o.customer_id = ?
      LIMIT 1
      `,
      [orderId, customerId]
    );

    return rows.length > 0 ? rows[0] : null;
  },
};

