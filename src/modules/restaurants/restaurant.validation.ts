import { z } from "zod";

export const createRestaurantSchema = z.object({
  name: z.string().trim().min(2).max(150),

  address: z.string().trim().min(5).max(255),

  latitude: z.number().min(-90).max(90),

  longitude: z.number().min(-180).max(180),
});

export type CreateRestaurantInput = z.infer<
  typeof createRestaurantSchema
>;
