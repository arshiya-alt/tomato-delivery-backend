import type { RowDataPacket } from "mysql2";

import { mysqlPool } from "../../config/database";

export const riderRepository = {
  async findByUserId(userId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT id, user_id, capacity, active_orders, status
       FROM riders
       WHERE user_id = ?`,
      [userId]
    );

    return rows[0] ?? null;
  },

  async findById(riderId: string) {
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT id, user_id, capacity, active_orders, status
       FROM riders
       WHERE id = ?`,
      [riderId]
    );

    return rows[0] ?? null;
  },
};
