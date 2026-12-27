import { z } from "zod";

export const supportAskSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
  question: z
    .string()
    .trim()
    .min(3, "Question must contain at least 3 characters")
    .max(1000, "Question cannot exceed 1000 characters"),
});

export type SupportAskInput = z.infer<typeof supportAskSchema>;
