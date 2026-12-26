import type { Request, Response } from "express";

import type { AuthRequest } from "../../middleware/auth.middleware";

import { AppError } from "../../middleware/error.middleware";

import { menuService } from "./menu.service";

import {
  createMenuItemSchema,
  updateMenuItemSchema,
} from "./menu.validation";

export const createMenuItemController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Login required");
  }

  const input = createMenuItemSchema.parse(req.body);

  const item = await menuService.create(
    req.user.userId,
    input
  );

  res.status(201).json({
    success: true,
    data: item,
  });
};

export const getMenuController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const restaurantId = String(req.params.restaurantId);

  const items = await menuService.getByRestaurant(
    restaurantId
  );

  res.status(200).json({
    success: true,
    data: items,
  });
};

export const updateMenuItemController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Login required");
  }

  const input = updateMenuItemSchema.parse(req.body);

  const item = await menuService.update(
    req.user.userId,
    String(req.params.id),
    input
  );

  res.status(200).json({
    success: true,
    data: item,
  });
};

export const deleteMenuItemController = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Login required");
  }

  await menuService.delete(
    req.user.userId,
    String(req.params.id)
  );

  res.status(200).json({
    success: true,
    message: "Menu item deleted",
  });
};
