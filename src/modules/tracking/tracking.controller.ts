import type { Response } from "express";

import type { AuthRequest } from "../../middleware/auth.middleware";

import { AppError } from "../../middleware/error.middleware";

import { trackingService } from "./tracking.service";

import { subscribeToOrder } from "./tracking.gateway";

export const trackOrderController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  const orderId = String(req.params.id);

  const order = await trackingService.getOrderForTracking(
    orderId,
    req.user.userId
  );

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  res.flushHeaders();

  // Send initial order status
  res.write(`event: order_status\n`);
  res.write(
    `data: ${JSON.stringify({
      order_id: order.id,
      status: order.status,
      rider_id: order.rider_id,
    })}\n\n`
  );

  const unsubscribe = await subscribeToOrder(
    orderId,
    res
  );

  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 15000);

  req.on("close", () => {
    clearInterval(heartbeat);
    void unsubscribe();
  });
};
