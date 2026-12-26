import {
  mysqlTable,
  varchar,
  decimal,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/mysql-core";

import { restaurants } from "./restaurants.schema";

export const menuItems = mysqlTable(
  "menu_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    restaurantId: varchar("restaurant_id", { length: 36 })
      .notNull()
      .references(() => restaurants.id),

    name: varchar("name", { length: 150 }).notNull(),

    description: varchar("description", { length: 500 }),

    price: decimal("price", {
      precision: 10,
      scale: 2,
    }).notNull(),

    isAvailable: boolean("is_available")
      .notNull()
      .default(true),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at")
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },
  (table) => [
    index("menu_restaurant_idx").on(table.restaurantId),
  ]
);
