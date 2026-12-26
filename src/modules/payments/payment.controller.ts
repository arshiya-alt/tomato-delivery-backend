import type { Request, Response } from "express";
import { z } from "zod";

import { AppError } from "../../middleware/error.middleware";

import { verifyWebhookSignature } from "./payment.webhook";
import { paymentService } from "./payment.service";

const paymentEventSchema = z.object({
  id: z.string().min(1),

  type: z.literal("payment.succeeded"),

  data: z.object({
    order_id: z.uuid(),
    amount: z.number().positive(),
  }),
});

export const paymentWebhookController = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!Buffer.isBuffer(req.body)) {
    throw new AppError(
      400,
      "INVALID_WEBHOOK_BODY",
      "Expected raw webhook body"
    );
  }

  // Verify signature before parsing JSON.
  verifyWebhookSignature(
    req.body,
    req.header("X-Signature")
  );

  const parsedBody = JSON.parse(
    req.body.toString("utf8")
  );

  const event = paymentEventSchema.parse(parsedBody);

  const result =
    await paymentService.processSucceededPayment(event);

  res.status(200).json({
    success: true,
    data: result,
  });
};

