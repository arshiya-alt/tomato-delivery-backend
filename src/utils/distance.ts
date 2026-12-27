const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number =>
  (degrees * Math.PI) / 180;

export const calculateDistanceKm = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number => {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return (
    2 *
    EARTH_RADIUS_KM *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
};

export const calculateEtaMinutes = (
  distanceKm: number,
  averageSpeedKmh = 15
): number => {
  if (distanceKm <= 0) return 0;

  return Math.ceil(
    (distanceKm / averageSpeedKmh) * 60
  );
};
