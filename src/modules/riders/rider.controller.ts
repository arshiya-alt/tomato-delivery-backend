import type { Response } from "express";

import type { AuthRequest } from "../../middleware/auth.middleware";

import { AppError } from "../../middleware/error.middleware";

import { riderLocationSchema } from "./rider.validation";

import { riderLocationService } from "./rider.location";

import { offerService } from "../dispatch/offer.service";

import { riderRepository } from "./rider.repository";

// ========================================
// HELPER: VERIFY RIDER OWNERSHIP
// ========================================

const getAuthenticatedRider = async (
  req: AuthRequest
) => {
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  // Find rider profile using authenticated user ID
  const rider = await riderRepository.findByUserId(
    req.user.userId
  );

  if (!rider) {
    throw new AppError(
      404,
      "RIDER_PROFILE_NOT_FOUND",
      "Rider profile does not exist"
    );
  }

  // Ensure URL rider ID matches authenticated rider profile
  if (rider.id !== String(req.params.id)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You cannot access another rider's account"
    );
  }

  return rider;
};

// ========================================
// 1. UPDATE RIDER LOCATION
// ========================================

export const updateRiderLocationController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const rider = await getAuthenticatedRider(req);

  const input = riderLocationSchema.parse(req.body);

  const result = await riderLocationService.updateLocation(
    rider.id,
    input.latitude,
    input.longitude
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

// ========================================
// 2. GET RIDER OFFERS
// ========================================

export const getRiderOffersController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const rider = await getAuthenticatedRider(req);

  const result = await offerService.getOffers(rider.id);

  res.status(200).json(result);
};

// ========================================
// 3. ACCEPT RIDER OFFER
// ========================================

export const acceptRiderOfferController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const rider = await getAuthenticatedRider(req);

  const result = await offerService.acceptOffer(
    rider.id,
    String(req.params.offerId)
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};


