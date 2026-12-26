import {
  mysqlTable,
  varchar,
  decimal,
  int,
  timestamp,
  mysqlEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

import { users } from "./users.schema";
import { restaurants } from "./restaurants.schema";
import { menuItems } from "./menu.schema";

// ==========================================
// ORDERS
// ==========================================

export const orders = mysqlTable(
  "orders",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    customerId: varchar("customer_id", { length: 36 })
      .notNull()
      .references(() => users.id),

    restaurantId: varchar("restaurant_id", { length: 36 })
      .notNull()
      .references(() => restaurants.id),

    riderId: varchar("rider_id", { length: 36 }),

    status: mysqlEnum("status", [
      "PLACED",
      "ACCEPTED",
      "READY",
      "PICKED_UP",
      "DELIVERED",
      "CANCELLED",
    ])
      .notNull()
      .default("PLACED"),

      paymentStatus: mysqlEnum("payment_status", [
  "PENDING",
  "SUCCEEDED",
  "FAILED",
])
  .notNull()
  .default("PENDING"),


    total: decimal("total", {
      precision: 10,
      scale: 2,
    }).notNull(),

    deliveryLatitude: decimal("delivery_latitude", {
      precision: 10,
      scale: 7,
    }).notNull(),

    deliveryLongitude: decimal("delivery_longitude", {
      precision: 10,
      scale: 7,
    }).notNull(),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at")
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },
  (table) => [
    index("orders_customer_idx").on(table.customerId),
    index("orders_restaurant_idx").on(table.restaurantId),
    index("orders_status_idx").on(table.status),
  ]
);

// ==========================================
// ORDER ITEMS
// ==========================================

export const orderItems = mysqlTable(
  "order_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .references(() => orders.id),

    menuItemId: varchar("menu_item_id", { length: 36 })
      .notNull()
      .references(() => menuItems.id),

    quantity: int("quantity").notNull(),

    price: decimal("price", {
      precision: 10,
      scale: 2,
    }).notNull(),
  },
  (table) => [
    index("order_items_order_idx").on(table.orderId),
  ]
);

// ==========================================
// IDEMPOTENCY KEYS
// ==========================================

export const idempotencyKeys = mysqlTable(
  "idempotency_keys",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id),

    key: varchar("key", { length: 255 })
      .notNull(),

       requestHash: varchar("request_hash", {
      length: 64,
    }).notNull(),

    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .references(() => orders.id),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("idempotency_user_key_unique").on(
      table.userId,
      table.key
    ),
  ]
);
