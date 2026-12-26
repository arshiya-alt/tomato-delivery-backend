import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware";

import { authorize } from "../../middleware/role.middleware";

import {
  createMenuItemController,
  getMenuController,
  updateMenuItemController,
  deleteMenuItemController,
} from "./menu.controller";

const router = Router();

// Public menu listing
router.get(
  "/restaurant/:restaurantId",
  getMenuController
);

// Restaurant owner creates menu item
router.post(
  "/",
  authenticate,
  authorize("RESTAURANT", "ADMIN"),
  createMenuItemController
);

// Update menu item
router.patch(
  "/:id",
  authenticate,
  authorize("RESTAURANT", "ADMIN"),
  updateMenuItemController
);

// Delete menu item
router.delete(
  "/:id",
  authenticate,
  authorize("RESTAURANT", "ADMIN"),
  deleteMenuItemController
);

export default router;
