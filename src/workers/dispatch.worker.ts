import "dotenv/config";

import { Worker } from "bullmq";

import { queueConnection } from "../config/queue";

import { dispatchEngine } from "../modules/dispatch/dispatch.engine";

import { mysqlPool } from "../config/database";

import { enqueueDispatch } from "../queues/dispatch.queue";

import type { RowDataPacket } from "mysql2";

export const dispatchWorker = new Worker(
  "tomato-dispatch",

  async (job) => {
    if (job.name === "dispatch-order") {
      return dispatchEngine.dispatch(job.data.orderId);
    }

    if (job.name === "expire-offer") {
      const { orderId, offerId } = job.data;

      const [result] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT status, expires_at
         FROM rider_offers
         WHERE id = ?`,
        [offerId]
      );

      const offer = result[0];

      if (!offer || offer.status !== "PENDING") {
        return;
      }

      if (new Date(offer.expires_at).getTime() > Date.now()) {
        return;
      }

      await mysqlPool.execute(
        `UPDATE rider_offers
         SET status = 'EXPIRED'
         WHERE id = ?
           AND status = 'PENDING'
           AND expires_at <= NOW()`,
        [offerId]
      );

      await enqueueDispatch(orderId);
    }
  },

  {
    connection: queueConnection,
    concurrency: 10,
  }
);

dispatchWorker.on("completed", (job) => {
  console.log(`Dispatch job completed: ${job.id}`);
});

dispatchWorker.on("failed", (job, error) => {
  console.error(
    `Dispatch job failed: ${job?.id}`,
    error
  );
});
