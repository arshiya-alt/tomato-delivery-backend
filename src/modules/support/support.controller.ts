import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../../middleware/auth.middleware";

import { supportAskSchema } from "./support.validation";
import { supportService } from "./support.service";

export const askSupportController = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { orderId, question } = supportAskSchema.parse(req.body);

    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (req.user.role !== "CUSTOMER") {
  res.status(403).json({
    success: false,
    message: "Only customers can access AI support",
  });
  return;
}

    const result = await supportService.ask(
      req.user.userId,
      orderId,
      question
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

