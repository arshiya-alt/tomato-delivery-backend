
import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware";

import { authorize } from "../../middleware/role.middleware";

import {
  createOrderController,
  getOrderController,
  updateOrderStatusController,
} from "./order.controller";

const router = Router();

// Create order (customer only)
router.post(
  "/",
  authenticate,
  authorize("CUSTOMER"),
  createOrderController
);

// Update order status
router.post(
  "/:id/status",
  authenticate,
  updateOrderStatusController
);

// Get order details
router.get(
  "/:id",
  authenticate,
  getOrderController
);

export default router;
