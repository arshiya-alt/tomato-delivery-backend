import {
  mysqlTable,
  varchar,
  int,
  timestamp,
  mysqlEnum,
} from "drizzle-orm/mysql-core";

import { users } from "./users.schema";

export const riders = mysqlTable("riders", {
  id: varchar("id", { length: 36 }).primaryKey(),

  userId: varchar("user_id", { length: 36 })
    .notNull()
    .unique()
    .references(() => users.id),

  status: mysqlEnum("status", [
    "AVAILABLE",
    "BUSY",
    "OFFLINE",
  ])
    .notNull()
    .default("OFFLINE"),

  capacity: int("capacity").notNull().default(2),

  activeOrders: int("active_orders").notNull().default(0),

  createdAt: timestamp("created_at")
    .defaultNow()
    .notNull(),
});
