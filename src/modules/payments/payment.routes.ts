import { Router } from "express";

import {
  paymentWebhookController,
} from "./payment.controller";

const router = Router();

// Payment webhook endpoint
router.post(
  "/webhook",
  paymentWebhookController
);

export default router;

