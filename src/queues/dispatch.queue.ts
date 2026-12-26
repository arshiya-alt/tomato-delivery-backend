import { Queue } from "bullmq";

import { queueConnection } from "../config/queue";

import type {
  DispatchJobData,
  OfferExpiryJobData,
} from "../modules/dispatch/dispatch.types";

export const dispatchQueue = new Queue(
  "tomato-dispatch",
  {
    connection: queueConnection,
    defaultJobOptions: {
      attempts: 3,

      backoff: {
        type: "exponential",
        delay: 1000,
      },

      removeOnComplete: 1000,
      removeOnFail: 1000,
    },
  }
);

// Queue a READY order for dispatch.
export const enqueueDispatch = async (
  orderId: string
) => {
  const data: DispatchJobData = {
    orderId,
  };

  return dispatchQueue.add(
    "dispatch-order",
    data,
    {
      jobId: `dispatch-${orderId}`,
    }
  );
};

// Schedule expiration of a rider offer.
export const enqueueOfferExpiry = async (
  orderId: string,
  offerId: string
) => {
  const data: OfferExpiryJobData = {
    orderId,
    offerId,
  };

  return dispatchQueue.add(
    "expire-offer",
    data,
    {
      delay: 30_000,
      jobId: `expire-${offerId}`,
    }
  );
};
