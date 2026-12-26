import type { PoolConnection } from "mysql2/promise";
import { mysqlPool } from "../../config/database";

export interface OrderRecord {
  id: string;
  customer_id: string;
  restaurant_id: string;
  rider_id: string | null;
  status: string;
  total: string;
  delivery_latitude: string;
  delivery_longitude: string;
}

export const orderRepository = {
  async findById(orderId: string) {
    const [rows] = await mysqlPool.execute(
      "SELECT * FROM orders WHERE id = ?",
      [orderId]
    );

    return (rows as OrderRecord[])[0] ?? null;
  },

  async findByIdForUpdate(
    connection: PoolConnection,
    orderId: string
  ) {
    const [rows] = await connection.execute(
      "SELECT * FROM orders WHERE id = ? FOR UPDATE",
      [orderId]
    );

    return (rows as OrderRecord[])[0] ?? null;
  },

  async findIdempotencyKey(
    connection: PoolConnection,
    userId: string,
    key: string
  ) {
    const [rows] = await connection.execute(
      `SELECT order_id, request_hash
       FROM idempotency_keys
       WHERE user_id = ? AND \`key\` = ?`,
      [userId, key]
    );

    return (
      rows as Array<{
        order_id: string;
        request_hash: string;
      }>
    )[0] ?? null;
  },
};
