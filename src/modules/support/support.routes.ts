import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware";
import { askSupportController } from "./support.controller";

const router = Router();

router.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "support module is available",
  });
});

router.post(
  "/ask",
  authenticate,
  askSupportController
);

export default router;

