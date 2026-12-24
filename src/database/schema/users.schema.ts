import {
  mysqlTable,
  varchar,
  mysqlEnum,
  timestamp,
  index,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 36 })
      .primaryKey(),

    name: varchar("name", { length: 150 })
      .notNull(),

    email: varchar("email", { length: 255 })
      .notNull()
      .unique(),

    passwordHash: varchar("password_hash", {
      length: 255,
    }).notNull(),

    role: mysqlEnum("role", [
      "CUSTOMER",
      "RESTAURANT",
      "RIDER",
      "ADMIN",
    ])
      .notNull()
      .default("CUSTOMER"),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at")
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },

  (table) => [
    index("users_role_idx").on(table.role),
  ]
);
