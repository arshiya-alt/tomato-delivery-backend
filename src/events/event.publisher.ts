import { redis } from "../config/redis";

export const eventPublisher = {
  async publishOrderStatus(
    orderId: string,
    status: string,
    riderId: string | null
  ) {
    await redis.publish(
      `tomato:order:${orderId}:tracking`,
      JSON.stringify({
        type: "order_status",
        order_id: orderId,
        status,
        rider_id: riderId,
        updated_at: new Date().toISOString(),
      })
    );
  },
};
