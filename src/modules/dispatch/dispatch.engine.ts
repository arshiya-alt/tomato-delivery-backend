import { dispatchRepository } from "./dispatch.repository";

import { riderLocationService } from "../riders/rider.location";

import { enqueueOfferExpiry } from "../../queues/dispatch.queue";

export const dispatchEngine = {
  async dispatch(orderId: string) {
    const order = await dispatchRepository.findReadyOrder(orderId);

    if (!order) {
      return {
        status: "ORDER_NOT_FOUND",
      };
    }

    if (
      order.status !== "READY" ||
      order.rider_id !== null
    ) {
      return {
        status: "ORDER_NOT_READY",
      };
    }

    const nearbyRiders =
      await riderLocationService.findNearby(
        Number(order.latitude),
        Number(order.longitude),
        5
      );

    for (const riderId of nearbyRiders) {
      const rider =
        await dispatchRepository.findAvailableRider(riderId);

      if (!rider) {
        continue;
      }

      const offer = await dispatchRepository.createOffer(
        orderId,
        riderId
      );

      if (offer) {
        await enqueueOfferExpiry(orderId, offer.offerId);

        return {
          status: "OFFER_CREATED",
          ...offer,
        };
      }
    }

    return {
      status: "NO_RIDER_AVAILABLE",
    };
  },
};
