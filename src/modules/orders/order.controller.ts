import type { Response } from "express";

import type { AuthRequest } from "../../middleware/auth.middleware";

import { AppError } from "../../middleware/error.middleware";

import {
  createOrderSchema,
  updateOrderStatusSchema,
} from "./order.validation";

import { orderService } from "./order.service";

// ========================================
// 1. CREATE ORDER
// ========================================

export const createOrderController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  // Verify authentication
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  // Read Idempotency-Key header
  const idempotencyKey = req.header("Idempotency-Key");

  // Validate Idempotency-Key
  if (
    !idempotencyKey ||
    idempotencyKey.trim().length === 0 ||
    idempotencyKey.length > 255
  ) {
    throw new AppError(
      400,
      "INVALID_IDEMPOTENCY_KEY",
      "A valid Idempotency-Key header is required"
    );
  }

  // Validate request body
  const input = createOrderSchema.parse(req.body);

  // Create order using service
  const order = await orderService.create(
    req.user.userId,
    idempotencyKey,
    input
  );

  // Send response
  res.status(201).json({
    id: order.id,
    status: order.status,
    total: order.total,
  });
};

// ========================================
// 2. GET ORDER BY ID
// ========================================

export const getOrderController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  // Verify authentication
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  const orderId = String(req.params.id);

  // Fetch order
  const order = await orderService.getById(orderId);

  // Verify order ownership
  if (
    req.user.role !== "ADMIN" &&
    order.customer_id !== req.user.userId
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You cannot access this order"
    );
  }

  // Send order details
  res.status(200).json({
    id: order.id,
    status: order.status,
    total: Number(order.total),
  });
};

// ========================================
// 3. UPDATE ORDER STATUS
// ========================================

export const updateOrderStatusController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  // Verify authentication
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  const orderId = String(req.params.id);

  // Validate requested status
  const { status } = updateOrderStatusSchema.parse(req.body);

  // Update status through service
  const updatedOrder = await orderService.updateStatus(
    orderId,
    req.user.userId,
    req.user.role,
    status
  );

  // Send response
  res.status(200).json({
    success: true,
    data: updatedOrder,
  });
};
