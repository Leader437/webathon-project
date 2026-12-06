/** Pure pricing formulas (API_CONTRACT.md §3). Unit-tested in pricing.calc.spec.ts. */
import type { TruckType } from '@prisma/client';
import {
  RATE_MAX_PAISA,
  RATE_MIN_PAISA,
  SUGGESTED_RATE_SHARE,
  TRUCK_SPECS,
  TRUCK_TYPES_BY_SIZE,
} from '../../config/pricing.config';

/** Smallest truck type whose default payload ≥ weight (trailer if heavier). */
export function fullTruckTypeFor(weightKg: number): TruckType {
  return (
    TRUCK_TYPES_BY_SIZE.find((t) => TRUCK_SPECS[t].payloadKg >= weightKg) ??
    'TRAILER_22_WHEELER'
  );
}

export function fullTruckEstimatePaisa(
  distanceKm: number,
  truckType: TruckType,
): number {
  return distanceKm * TRUCK_SPECS[truckType].perKmPkr * 100;
}

const roundTo50 = (paisa: number) => Math.round(paisa / 50) * 50;
const clampRate = (paisa: number) =>
  Math.min(RATE_MAX_PAISA, Math.max(RATE_MIN_PAISA, paisa));

/** Suggested per-kg rate for a trip, clamped to the allowed trip rate range. */
export function suggestRate(distanceKm: number, truckType: TruckType) {
  const spec = TRUCK_SPECS[truckType];
  const raw =
    ((distanceKm * spec.perKmPkr) / spec.payloadKg) *
    SUGGESTED_RATE_SHARE *
    100;
  const suggested = clampRate(roundTo50(raw));
  return {
    distanceKm,
    suggestedRatePerKgPaisa: suggested,
    minPaisa: clampRate(Math.round(suggested * 0.8)),
    maxPaisa: clampRate(Math.round(suggested * 1.2)),
  };
}

export interface QuoteInput {
  distanceKm: number;
  weightKg: number;
  ratePerKgPaisa: number;
}

export function quote({ distanceKm, weightKg, ratePerKgPaisa }: QuoteInput) {
  const freightPaisa = weightKg * ratePerKgPaisa;
  const fullTruckType = fullTruckTypeFor(weightKg);
  const estimate = fullTruckEstimatePaisa(distanceKm, fullTruckType);
  return {
    distanceKm,
    weightKg,
    ratePerKgPaisa,
    freightPaisa,
    fullTruckType,
    fullTruckEstimatePaisa: estimate,
    savingPaisa: Math.max(0, estimate - freightPaisa),
  };
}
export type Quote = ReturnType<typeof quote>;

export function commission(freightPaisa: number, bps: number) {
  const commissionPaisa = Math.round((freightPaisa * bps) / 10000);
  return {
    commissionPaisa,
    carrierPayoutPaisa: freightPaisa - commissionPaisa,
  };
}
