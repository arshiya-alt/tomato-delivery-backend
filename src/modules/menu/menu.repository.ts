import { eq } from "drizzle-orm";

import { db } from "../../config/database";

import { menuItems } from "../../database/schema/menu.schema";

export const menuRepository = {
  async create(data: typeof menuItems.$inferInsert) {
    await db.insert(menuItems).values(data);
    return data;
  },

  async findByRestaurant(restaurantId: string) {
    return db
      .select()
      .from(menuItems)
      .where(eq(menuItems.restaurantId, restaurantId));
  },

  async findById(id: string) {
    const result = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.id, id))
      .limit(1);

    return result[0] ?? null;
  },

  async update(
    id: string,
    data: Partial<typeof menuItems.$inferInsert>
  ) {
    await db
      .update(menuItems)
      .set(data)
      .where(eq(menuItems.id, id));

    return this.findById(id);
  },

  async delete(id: string) {
    await db
      .delete(menuItems)
      .where(eq(menuItems.id, id));
  },
};
