import type { Request, Response } from "express";

import { restaurantService } from "./restaurant.service";

import { createRestaurantSchema } from "./restaurant.validation";

import { AppError } from "../../middleware/error.middleware";

import type { AuthRequest } from "../../middleware/auth.middleware";

// ========================================
// 1. CREATE RESTAURANT
// ========================================

export const createRestaurantController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  const input = createRestaurantSchema.parse(req.body);

  const restaurant = await restaurantService.create(
    req.user.userId,
    input
  );

  res.status(201).json({
    success: true,
    message: "Restaurant created successfully",
    data: restaurant,
  });
};

// ========================================
// 2. GET ALL RESTAURANTS
// ========================================

export const getRestaurantsController = async (
  _req: Request,
  res: Response
): Promise<void> => {
  const restaurants = await restaurantService.getAll();

  res.status(200).json({
    success: true,
    data: restaurants,
  });
};

// ========================================
// 3. GET RESTAURANT BY ID
// ========================================

export const getRestaurantController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const restaurantId = String(req.params.id);

  const restaurant = await restaurantService.getById(
    restaurantId
  );

  if (!restaurant) {
    throw new AppError(
      404,
      "RESTAURANT_NOT_FOUND",
      "Restaurant not found"
    );
  }

  res.status(200).json({
    success: true,
    data: restaurant,
  });
};

// ========================================
// 4. GET MY RESTAURANTS
// ========================================

export const getMyRestaurantsController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required"
    );
  }

  const restaurants = await restaurantService.getMine(
    req.user.userId
  );

  res.status(200).json({
    success: true,
    data: restaurants,
  });
};

