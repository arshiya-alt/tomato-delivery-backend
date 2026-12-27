
import { randomUUID } from "node:crypto";

import { mysqlPool } from "../../src/config/database";
import { offerService } from "../../src/modules/dispatch/offer.service";

describe("Tomato dispatch concurrency", () => {
  let customerId: string;
  let restaurantUserId: string;
  let restaurantId: string;

  let riderUser1: string;
  let riderUser2: string;

  let rider1Id: string;
  let rider2Id: string;

  let orderId: string;

  let offer1Id: string;
  let offer2Id: string;

  beforeAll(() => {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error("DATABASE_URL is missing");
    }

    const databaseName = new URL(databaseUrl).pathname.slice(1);

    if (databaseName !== "tomato_delivery_test") {
      throw new Error(
        "Concurrency tests must use tomato_delivery_test"
      );
    }
  });

  afterAll(async () => {
    await mysqlPool.end();
  });

  beforeEach(() => {
    customerId = randomUUID();
    restaurantUserId = randomUUID();
    restaurantId = randomUUID();

    riderUser1 = randomUUID();
    riderUser2 = randomUUID();

    rider1Id = randomUUID();
    rider2Id = randomUUID();

    orderId = randomUUID();

    offer1Id = randomUUID();
    offer2Id = randomUUID();
  });

  it("prevents double assignment and capacity overflow", async () => {
    try {
      // 1. Create users

      for (const [id, role] of [
        [customerId, "CUSTOMER"],
        [restaurantUserId, "RESTAURANT"],
        [riderUser1, "RIDER"],
        [riderUser2, "RIDER"],
      ]) {
        await mysqlPool.execute(
          `INSERT INTO users (
            id,
            name,
            email,
            password_hash,
            role
          )
          VALUES (?, 'Test User', ?, 'test-hash', ?)`,
          [id, `${id}@example.com`, role]
        );
      }

      // 2. Create restaurant

      await mysqlPool.execute(
        `INSERT INTO restaurants (
          id,
          owner_id,
          name,
          address,
          latitude,
          longitude
        )
        VALUES (?, ?, 'Test Restaurant', 'Test Address', 12.9352, 77.6245)`,
        [restaurantId, restaurantUserId]
      );

      // 3. Create riders with capacity 1

      for (const [riderId, userId] of [
        [rider1Id, riderUser1],
        [rider2Id, riderUser2],
      ]) {
        await mysqlPool.execute(
          `INSERT INTO riders (
            id,
            user_id,
            status,
            capacity,
            active_orders
          )
          VALUES (?, ?, 'AVAILABLE', 1, 0)`,
          [riderId, userId]
        );
      }

      // 4. Create READY order

      await mysqlPool.execute(
        `INSERT INTO orders (
          id,
          customer_id,
          restaurant_id,
          status,
          total,
          delivery_latitude,
          delivery_longitude
        )
        VALUES (?, ?, ?, 'READY', 100.00, 12.94, 77.63)`,
        [orderId, customerId, restaurantId]
      );

      // 5. Create two competing pending offers

      const futureExpiry = new Date(Date.now() + 30000);

      for (const [offerId, riderId] of [
        [offer1Id, rider1Id],
        [offer2Id, rider2Id],
      ]) {
        await mysqlPool.execute(
          `INSERT INTO rider_offers (
            id,
            order_id,
            rider_id,
            status,
            expires_at
          )
          VALUES (?, ?, ?, 'PENDING', ?)`,
          [offerId, orderId, riderId, futureExpiry]
        );
      }

      // 6. Both riders accept simultaneously

      const results = await Promise.allSettled([
        offerService.acceptOffer(rider1Id, offer1Id),
        offerService.acceptOffer(rider2Id, offer2Id),
      ]);

      const successful = results.filter(
        (result) => result.status === "fulfilled"
      );

      const failed = results.filter(
        (result) => result.status === "rejected"
      );

      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(1);

      // 7. Verify order assignment

      const [orders] = await mysqlPool.execute<any[]>(
        `SELECT rider_id
         FROM orders
         WHERE id = ?`,
        [orderId]
      );

      expect(orders).toHaveLength(1);

      expect([rider1Id, rider2Id]).toContain(
        orders[0].rider_id
      );

      // 8. Verify rider capacity

      const [riders] = await mysqlPool.execute<any[]>(
        `SELECT capacity, active_orders
         FROM riders
         WHERE id IN (?, ?)`,
        [rider1Id, rider2Id]
      );

      expect(riders).toHaveLength(2);

      for (const rider of riders) {
        expect(Number(rider.active_orders)).toBeLessThanOrEqual(
          Number(rider.capacity)
        );
      }

      const totalActiveOrders = riders.reduce(
        (sum, rider) => sum + Number(rider.active_orders),
        0
      );

      expect(totalActiveOrders).toBe(1);

      // 9. Verify offer statuses

      const [offers] = await mysqlPool.execute<any[]>(
        `SELECT id, status
         FROM rider_offers
         WHERE order_id = ?`,
        [orderId]
      );

      expect(offers).toHaveLength(2);

      const acceptedOffers = offers.filter(
        (offer) => offer.status === "ACCEPTED"
      );

      expect(acceptedOffers).toHaveLength(1);

    } finally {
      // 10. Clean up test records

      await mysqlPool.execute(
        "DELETE FROM rider_offers WHERE order_id = ?",
        [orderId]
      );

      await mysqlPool.execute(
        "DELETE FROM orders WHERE id = ?",
        [orderId]
      );

      await mysqlPool.execute(
        "DELETE FROM riders WHERE id IN (?, ?)",
        [rider1Id, rider2Id]
      );

      await mysqlPool.execute(
        "DELETE FROM restaurants WHERE id = ?",
        [restaurantId]
      );

      await mysqlPool.execute(
        `DELETE FROM users
         WHERE id IN (?, ?, ?, ?)`,
        [
          customerId,
          restaurantUserId,
          riderUser1,
          riderUser2,
        ]
      );
    }
  });
});

