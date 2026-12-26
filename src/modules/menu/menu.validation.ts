import { z } from "zod";

export const createMenuItemSchema = z.object({
  restaurantId: z.uuid(),

  name: z.string().trim().min(2).max(150),

  description: z.string().max(500).optional(),

  price: z.number().positive(),

  isAvailable: z.boolean().optional(),
});

export const updateMenuItemSchema =
  createMenuItemSchema
    .omit({ restaurantId: true })
    .partial();

export type CreateMenuItemInput = z.infer<
  typeof createMenuItemSchema
>;

export type UpdateMenuItemInput = z.infer<
  typeof updateMenuItemSchema
>;
