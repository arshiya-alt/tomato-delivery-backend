import type { Response } from "express";

import { Redis } from "ioredis";

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
  throw new Error("REDIS_URL is missing");
}

export const subscribeToOrder = async (
  orderId: string,
  res: Response
): Promise<() => Promise<void>> => {
  const subscriber = new Redis(redisUrl);

  const channel = `tomato:order:${orderId}:tracking`;

  await subscriber.subscribe(channel);

  subscriber.on("message", (_channel, message) => {
  try {
    const payload = JSON.parse(message);

    const eventType =
      payload.type === "order_status"
        ? "order_status"
        : "rider_location";

    res.write(`event: ${eventType}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  } catch (error) {
    console.error("SSE event processing failed:", error);
  }
});

  return async () => {
    await subscriber.unsubscribe(channel);
    subscriber.disconnect();
  };
};
