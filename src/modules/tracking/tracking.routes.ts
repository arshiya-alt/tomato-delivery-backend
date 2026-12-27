import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware";

import { authorize } from "../../middleware/role.middleware";

import { trackOrderController } from "./tracking.controller";

const router = Router();

router.get(
  "/:id/track",
  authenticate,
  authorize("CUSTOMER"),
  trackOrderController
);

export default router;

