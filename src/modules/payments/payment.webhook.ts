import { createHmac, timingSafeEqual } from "node:crypto";

import { AppError } from "../../middleware/error.middleware";

const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET;

if (!WEBHOOK_SECRET) {
  throw new Error("PAYMENT_WEBHOOK_SECRET is missing");
}

export const verifyWebhookSignature = (
  rawBody: Buffer,
  signatureHeader: string | undefined
): void => {
  if (!signatureHeader) {
    throw new AppError(
      401,
      "INVALID_SIGNATURE",
      "Missing webhook signature"
    );
  }

  const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(
    signatureHeader
  );

  if (!match) {
    throw new AppError(
      401,
      "INVALID_SIGNATURE",
      "Malformed webhook signature"
    );
  }

  const timestamp = Number(match[1]);
  const providedSignature = Buffer.from(match[2], "hex");

  // Reject old or future timestamps outside five minutes.
  if (
    !Number.isFinite(timestamp) ||
    Math.abs(Date.now() / 1000 - timestamp) > 300
  ) {
    throw new AppError(
      401,
      "INVALID_SIGNATURE",
      "Webhook signature has expired"
    );
  }

  const signedPayload = Buffer.concat([
    Buffer.from(`${timestamp}.`, "utf8"),
    rawBody,
  ]);

  const expectedSignature = createHmac(
    "sha256",
    WEBHOOK_SECRET
  )
    .update(signedPayload)
    .digest();

  if (
    providedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(
      providedSignature,
      expectedSignature
    )
  ) {
    throw new AppError(
      401,
      "INVALID_SIGNATURE",
      "Webhook signature verification failed"
    );
  }
};
