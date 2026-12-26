import "dotenv/config";

import { Redis } from "ioredis";

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
  throw new Error("REDIS_URL is missing");
}

export const queueConnection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
});