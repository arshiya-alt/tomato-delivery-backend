import {
  mysqlTable,
  varchar,
  mysqlEnum,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

import { orders } from "./orders.schema";
import { riders } from "./riders.schema";

// ========================================
// RIDER OFFERS
// ========================================

export const riderOffers = mysqlTable(
  "rider_offers",
  {
    id: varchar("id", { length: 36 })
      .primaryKey(),

    orderId: varchar("order_id", {
      length: 36,
    })
      .notNull()
      .references(() => orders.id),

    riderId: varchar("rider_id", {
      length: 36,
    })
      .notNull()
      .references(() => riders.id),

    status: mysqlEnum("status", [
      "PENDING",
      "ACCEPTED",
      "EXPIRED",
      "REJECTED",
    ])
      .notNull()
      .default("PENDING"),

    expiresAt: timestamp("expires_at")
      .notNull(),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at")
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },

  (table) => [
    index("offers_order_idx").on(table.orderId),

    index("offers_rider_idx").on(table.riderId),

    index("offers_status_idx").on(table.status),

    index("offers_expiry_idx").on(table.expiresAt),

    uniqueIndex("offers_order_rider_unique").on(
      table.orderId,
      table.riderId
    ),
  ]
);
