import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware";

import { authorize } from "../../middleware/role.middleware";

import {
  updateRiderLocationController,
  getRiderOffersController,
  acceptRiderOfferController,
} from "./rider.controller";

const router = Router();

// Update rider GPS
router.post(
  "/:id/location",
  authenticate,
  authorize("RIDER"),
  updateRiderLocationController
);

// List pending offers
router.get(
  "/:id/offers",
  authenticate,
  authorize("RIDER"),
  getRiderOffersController
);

// Accept offer
router.post(
  "/:id/offers/:offerId/accept",
  authenticate,
  authorize("RIDER"),
  acceptRiderOfferController
);

export default router;

