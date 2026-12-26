import { z } from "zod";

export const createOrderSchema = z.object({
  restaurantId: z.uuid(),

  items: z.array(
    z.object({
      menuItemId: z.uuid(),
      quantity: z.number().int().positive(),
    })
  ).min(1),

  deliveryLatitude: z.number().min(-90).max(90),

  deliveryLongitude: z.number().min(-180).max(180),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "ACCEPTED",
    "READY",
    "PICKED_UP",
    "DELIVERED",
    "CANCELLED",
  ]),
});

export type CreateOrderInput = z.infer<
  typeof createOrderSchema
>;
