
import "dotenv/config";

import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing");
}

export const mysqlPool = mysql.createPool({
  uri: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: true,
  },
  waitForConnections: true,
  connectionLimit: 10,
});

export const db = drizzle({
  client: mysqlPool,
});

export const checkDatabaseConnection = async () => {
  const connection = await mysqlPool.getConnection();

  try {
    await connection.ping();
    console.log("MySQL connected successfully");
  } finally {
    connection.release();
  }
};

