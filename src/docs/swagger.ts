import { Application } from "express";
import swaggerUi from "swagger-ui-express";

const swaggerDocument = {
  openapi: "3.0.3",

  info: {
    title: "Tomato Food Delivery API",
    version: "1.0.0",
    description:
      "Food delivery and real-time rider dispatch system",
  },

  servers: [
    {
      url: "http://localhost:3000",
    },
  ],

  paths: {
    "/health": {
      get: {
        summary: "Check API health",
        responses: {
          "200": {
            description: "API is running",
          },
        },
      },
    },
  },
};

export const setupSwagger = (app: Application): void => {
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument)
  );
};
