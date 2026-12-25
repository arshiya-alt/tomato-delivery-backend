import {
  mysqlTable,
  varchar,
  double,
  timestamp,
  index,
} from "drizzle-orm/mysql-core";

import { users } from "./users.schema";

export const restaurants = mysqlTable(
  "restaurants",
  {
    id: varchar("id", { length: 36 })
      .primaryKey(),

    ownerId: varchar("owner_id", { length: 36 })
      .notNull()
      .references(() => users.id),

    name: varchar("name", { length: 150 })
      .notNull(),

    address: varchar("address", { length: 255 })
      .notNull(),

    latitude: double("latitude").notNull(),

    longitude: double("longitude").notNull(),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at")
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },
  (table) => [
    index("restaurants_owner_idx").on(table.ownerId),
  ]
);