import express, {
  type Express,
  type Request,
  type Response,
} from "express";

import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Middleware
import { errorMiddleware } from "./middleware/error.middleware";

// Module routes
import authRoutes from "./modules/auth/auth.routes";
import userRoutes from "./modules/users/user.routes";
import restaurantRoutes from "./modules/restaurants/restaurant.routes";
import menuRoutes from "./modules/menu/menu.routes";
import orderRoutes from "./modules/orders/order.routes";
import riderRoutes from "./modules/riders/rider.routes";
import dispatchRoutes from "./modules/dispatch/dispatch.routes";
import paymentRoutes from "./modules/payments/payment.routes";
import trackingRoutes from "./modules/tracking/tracking.routes";
import supportRoutes from "./modules/support/support.routes";

// Swagger
import { setupSwagger } from "./docs/swagger";

// Initialize Express
const app: Express = express();

// ==========================================
// 1. SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Idempotency-Key",
      "X-Signature",
    ],
  })
);

// ==========================================
// 2. PAYMENT WEBHOOK RAW BODY
// ==========================================

// Must be registered before express.json()
// to preserve the exact bytes used for HMAC.
//
// paymentRoutes must define POST /webhook.
// The webhook handler must parse and validate
// the raw Buffer after verifying the signature.

app.use(
  "/api/payments",
  express.raw({ type: "application/json" }),
  paymentRoutes
);

// ==========================================
// 3. REQUEST BODY PARSERS
// ==========================================

app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// ==========================================
// 4. HEALTH CHECK
// ==========================================

app.get(
  "/health",
  (_req: Request, res: Response): void => {
    res.status(200).json({
      success: true,
      message: "Tomato API is running",
      timestamp: new Date().toISOString(),
    });
  }
);

// ==========================================
// 5. API ROUTES
// ==========================================

// Authentication
app.use("/api/auth", authRoutes);

// Users
app.use("/api/users", userRoutes);

// Restaurants
app.use("/api/restaurants", restaurantRoutes);

// Menu
app.use("/api/menu", menuRoutes);

// Orders
app.use("/api/orders", orderRoutes);

// Riders
app.use("/api/riders", riderRoutes);

// Dispatch
app.use("/api/dispatch", dispatchRoutes);

// Tracking
// Must define GET /:id/track
app.use("/api/orders", trackingRoutes);

// AI support
app.use("/api/support", supportRoutes);

// ==========================================
// 6. SWAGGER DOCUMENTATION
// ==========================================

setupSwagger(app);

// ==========================================
// 7. 404 NOT FOUND HANDLER
// ==========================================

app.use(
  (_req: Request, res: Response): void => {
    res.status(404).json({
      success: false,
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "The requested API endpoint does not exist",
      },
    });
  }
);

// ==========================================
// 8. GLOBAL ERROR HANDLER
// ==========================================

// Always register after routes
app.use(errorMiddleware);

// ==========================================
// 9. EXPORT EXPRESS APPLICATION
// ==========================================

export default app;