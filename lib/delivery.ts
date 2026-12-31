export const DELIVERY_CHARGE = 350;
export const FREE_DELIVERY_FROM = 5;

export type DeliveryRule = { charge: number; freeFrom: number };

export function deliveryFor(pieces: number, rule: DeliveryRule) {
  if (pieces < 1) return { charge: 0, free: false, left: rule.freeFrom };
  const free = rule.freeFrom > 0 && pieces >= rule.freeFrom;
  return { charge: free ? 0 : rule.charge, free, left: Math.max(0, rule.freeFrom - pieces) };
}
