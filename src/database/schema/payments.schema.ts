import {
  mysqlTable,
  varchar,
  decimal,
  mysqlEnum,
  timestamp,
  index,
} from "drizzle-orm/mysql-core";

import { orders } from "./orders.schema";

export const payments = mysqlTable(
  "payments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .references(() => orders.id),

    providerEventId: varchar("provider_event_id", {
      length: 255,
    })
      .notNull()
      .unique(),

    amount: decimal("amount", {
      precision: 10,
      scale: 2,
    }).notNull(),

    status: mysqlEnum("status", [
      "SUCCEEDED",
      "FAILED",
    ]).notNull(),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("payments_order_idx").on(table.orderId),
  ]
);
