import { Router } from "express";

import {
  registerController,
  loginController,
} from "./auth.controller";

import {authenticate} from
"../../middleware/auth.middleware";

import { authorize } from "../../middleware/role.middleware";

import { AuthRequest } from "../../middleware/auth.middleware";

const router = Router();

router.post("/register", registerController);
router.post("/login", loginController);

router.get(
  "/me",
  authenticate,
  authorize("CUSTOMER", "RESTAURANT", "RIDER", "ADMIN"),
  (req: AuthRequest, res) => {
    res.status(200).json({
      success: true,
      data: {
        userId: req.user?.userId,
        role: req.user?.role,
      },
    });
  }
);

export default router;
