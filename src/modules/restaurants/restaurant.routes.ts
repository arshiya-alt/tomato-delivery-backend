import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware";

import { authorize } from "../../middleware/role.middleware";

import {
  createRestaurantController,
  getRestaurantsController,
  getRestaurantController,
  getMyRestaurantsController,
} from "./restaurant.controller";

const router = Router();

// Get all restaurants
router.get("/", getRestaurantsController);

// Get restaurants owned by the logged-in user
router.get(
  "/mine",
  authenticate,
  authorize("RESTAURANT", "ADMIN"),
  getMyRestaurantsController
);

// Create restaurant
router.post(
  "/",
  authenticate,
  authorize("RESTAURANT", "ADMIN"),
  createRestaurantController
);

// Get restaurant by ID
router.get("/:id", getRestaurantController);

export default router;


