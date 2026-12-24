import "dotenv/config";

import app from "./app";

import {
  checkDatabaseConnection,
  mysqlPool,
} from "./config/database";

const PORT = Number(process.env.PORT || 3000);

const startServer = async (): Promise<void> => {
  try {
    // Connect to MySQL before starting Express
    await checkDatabaseConnection();

    const server = app.listen(PORT, () => {
      console.log(`
=======================================
       TOMATO DELIVERY BACKEND
=======================================

Server running on port ${PORT}

API:
http://localhost:${PORT}

Health:
http://localhost:${PORT}/health

Swagger:
http://localhost:${PORT}/docs

=======================================
      `);
    });

    const shutdown = (): void => {
      console.log("Shutting down Tomato server...");

      server.close(async () => {
        await mysqlPool.end();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

  } catch (error) {
    console.error("Failed to start Tomato backend:", error);
    process.exit(1);
  }
};

void startServer();
