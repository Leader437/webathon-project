import { TruckType } from '@prisma/client';

/** API_CONTRACT.md §3 — estimates, labelled as such in the UI. */
export const TRUCK_SPECS: Record<
  TruckType,
  { payloadKg: number; perKmPkr: number }
> = {
  SHEHZORE: { payloadKg: 1500, perKmPkr: 70 },
  MAZDA: { payloadKg: 5000, perKmPkr: 110 },
  SIX_WHEELER: { payloadKg: 10000, perKmPkr: 160 },
  TEN_WHEELER: { payloadKg: 18000, perKmPkr: 220 },
  TRAILER_22_WHEELER: { payloadKg: 35000, perKmPkr: 300 },
};

/** Smallest first. */
export const TRUCK_TYPES_BY_SIZE: TruckType[] = [
  'SHEHZORE',
  'MAZDA',
  'SIX_WHEELER',
  'TEN_WHEELER',
  'TRAILER_22_WHEELER',
];

/** Suggested rate = full-truck cost per kg × this share. */
export const SUGGESTED_RATE_SHARE = 0.6;
export const RATE_MIN_PAISA = 100;
export const RATE_MAX_PAISA = 100000;
