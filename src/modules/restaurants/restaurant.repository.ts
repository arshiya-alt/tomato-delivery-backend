import { eq } from "drizzle-orm";

import { db } from "../../config/database";

import { restaurants } from "../../database/schema/restaurants.schema";

export const restaurantRepository = {
  // Create restaurant
  async create(data: typeof restaurants.$inferInsert) {
    await db.insert(restaurants).values(data);

    return data;
  },

  // Find restaurant by ID
  async findById(id: string) {
    const result = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, id))
      .limit(1);

    return result[0] ?? null;
  },

  // Find restaurants belonging to an owner
  async findByOwner(ownerId: string) {
    return db
      .select()
      .from(restaurants)
      .where(eq(restaurants.ownerId, ownerId));
  },

  // Get all restaurants
  async findAll() {
    return db.select().from(restaurants);
  },
};
