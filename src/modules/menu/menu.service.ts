import { randomUUID } from "node:crypto";

import { menuRepository } from "./menu.repository";

import { restaurantRepository } from "../restaurants/restaurant.repository";

import { AppError } from "../../middleware/error.middleware";

import type {
  CreateMenuItemInput,
  UpdateMenuItemInput,
} from "./menu.validation";

// ========================================
// CHECK RESTAURANT OWNERSHIP
// ========================================

const assertOwner = async (
  restaurantId: string,
  userId: string
): Promise<void> => {
  const restaurant =
    await restaurantRepository.findById(restaurantId);

  if (!restaurant) {
    throw new AppError(
      404,
      "RESTAURANT_NOT_FOUND",
      "Restaurant not found"
    );
  }

  if (restaurant.ownerId !== userId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not own this restaurant"
    );
  }
};

// ========================================
// MENU SERVICE
// ========================================

export const menuService = {

  // CREATE MENU ITEM
  async create(
    userId: string,
    input: CreateMenuItemInput
  ) {
    await assertOwner(input.restaurantId, userId);

    return menuRepository.create({
      id: randomUUID(),
      restaurantId: input.restaurantId,
      name: input.name,
      description: input.description,
      price: input.price.toFixed(2),
      isAvailable: input.isAvailable ?? true,
    });
  },

  // GET MENU BY RESTAURANT
  async getByRestaurant(restaurantId: string) {
    return menuRepository.findByRestaurant(restaurantId);
  },

  // UPDATE MENU ITEM
  async update(
    userId: string,
    itemId: string,
    input: UpdateMenuItemInput
  ) {
    const item = await menuRepository.findById(itemId);

    if (!item) {
      throw new AppError(
        404,
        "MENU_ITEM_NOT_FOUND",
        "Menu item not found"
      );
    }

    await assertOwner(item.restaurantId, userId);

    // Separate numeric price from other fields
    const { price, ...otherFields } = input;

    return menuRepository.update(itemId, {
      ...otherFields,

      ...(price !== undefined
        ? { price: price.toFixed(2) }
        : {}),
    });
  },

  // DELETE MENU ITEM
  async delete(
    userId: string,
    itemId: string
  ) {
    const item = await menuRepository.findById(itemId);

    if (!item) {
      throw new AppError(
        404,
        "MENU_ITEM_NOT_FOUND",
        "Menu item not found"
      );
    }

    await assertOwner(item.restaurantId, userId);

    await menuRepository.delete(itemId);
  },
};

