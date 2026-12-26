
export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "READY"
  | "PICKED_UP"
  | "DELIVERED"
  | "CANCELLED";

const transitions: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["READY", "CANCELLED"],
  READY: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const canTransition = (
  current: OrderStatus,
  next: OrderStatus
): boolean => {
  return transitions[current].includes(next);
};