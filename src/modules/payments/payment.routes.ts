import { Router } from "express";

const router = Router();

router.post("/webhook", (req, res) => {
  // Signature verification belongs here,
  // before parsing the webhook JSON.

  if (!Buffer.isBuffer(req.body)) {
    res.status(400).json({
      success: false,
      error: {
        code: "INVALID_BODY",
        message: "Expected raw request body",
      },
    });
    return;
  }

  // The payment.webhook.ts module will verify
  // the HMAC signature and process the event.

  res.status(501).json({
    success: false,
    error: {
      code: "NOT_IMPLEMENTED",
      message: "Payment webhook handler is not implemented",
    },
  });
});

export default router;
