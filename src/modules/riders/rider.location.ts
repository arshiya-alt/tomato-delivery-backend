import { redis } from "../../config/redis";

const GEO_KEY = "tomato:riders:locations";

export const riderLocationService = {
  async updateLocation(
    riderId: string,
    latitude: number,
    longitude: number
  ) {
    await redis.geoadd(
      GEO_KEY,
      longitude,
      latitude,
      riderId
    );

    await redis.set(
      `tomato:rider:${riderId}:last_seen`,
      Date.now().toString(),
      "EX",
      120
    );

    return {
      riderId,
      latitude,
      longitude,
      updatedAt: new Date().toISOString(),
    };
  },

  async isOnline(riderId: string): Promise<boolean> {
    const lastSeen = await redis.get(
      `tomato:rider:${riderId}:last_seen`
    );

    if (!lastSeen) return false;

    return Date.now() - Number(lastSeen) < 60_000;
  },

  async findNearby(
    latitude: number,
    longitude: number,
    radiusKm = 5
  ): Promise<string[]> {
    const candidates = (await redis.geosearch(
      GEO_KEY,
      "FROMLONLAT",
      longitude,
      latitude,
      "BYRADIUS",
      radiusKm,
      "km",
      "ASC"
    )) as string[];

    const onlineRiders: string[] = [];

    for (const riderId of candidates) {
      if (await this.isOnline(riderId)) {
        onlineRiders.push(riderId);
      }
    }

    return onlineRiders;
  },
};
