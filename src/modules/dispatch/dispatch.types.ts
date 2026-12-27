

export type OfferStatus =
  | "PENDING"
  | "ACCEPTED"
  | "EXPIRED"
  | "REJECTED";

export interface DispatchJobData {
  orderId: string;
  retryAttempt?: number;
}

export interface OfferExpiryJobData {
  orderId: string;
  offerId: string;
}

export interface RiderCandidate {
  riderId: string;
  distanceKm: number;
}

export interface DispatchResult {
  orderId: string;
  riderId: string | null;
  offerId: string | null;
  status:
    | "OFFER_CREATED"
    | "NO_RIDER_AVAILABLE"
    | "ALREADY_ASSIGNED";
}
