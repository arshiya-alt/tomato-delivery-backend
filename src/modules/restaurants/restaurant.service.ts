import { randomUUID } from "node:crypto";

import { restaurantRepository } from "./restaurant.repository";

import type { CreateRestaurantInput } from "./restaurant.validation";

export const restaurantService = {
  // Create restaurant
  async create(
    ownerId: string,
    input: CreateRestaurantInput
  ) {
    const restaurant = {
      id: randomUUID(),
      ownerId,
      name: input.name,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
    };

    return restaurantRepository.create(restaurant);
  },

  // Get restaurant by ID
  async getById(id: string) {
    return restaurantRepository.findById(id);
  },

  // Get all restaurants
  async getAll() {
    return restaurantRepository.findAll();
  },

  // Get restaurants belonging to a user
  async getMine(ownerId: string) {
    return restaurantRepository.findByOwner(ownerId);
  },
};
