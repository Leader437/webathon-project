import type {
  GoodsCategory,
  ShipmentStatus,
  TicketCategory,
  TripStatus,
  TruckType,
} from '@/types/api'

export const truckTypeLabel: Record<TruckType, string> = {
  SHEHZORE: 'Shehzore (~1.5 t)',
  MAZDA: 'Mazda (~5 t)',
  SIX_WHEELER: '6-wheeler (~10 t)',
  TEN_WHEELER: '10-wheeler (~18 t)',
  TRAILER_22_WHEELER: '22-wheeler trailer (~35 t)',
}

export const truckTypeShort: Record<TruckType, string> = {
  SHEHZORE: 'Shehzore',
  MAZDA: 'Mazda',
  SIX_WHEELER: '6-wheeler',
  TEN_WHEELER: '10-wheeler',
  TRAILER_22_WHEELER: 'Trailer',
}

export const truckTypeDefaultPayload: Record<TruckType, number> = {
  SHEHZORE: 1500,
  MAZDA: 5000,
  SIX_WHEELER: 10000,
  TEN_WHEELER: 18000,
  TRAILER_22_WHEELER: 35000,
}

export const goodsCategoryLabel: Record<GoodsCategory, string> = {
  GENERAL: 'General goods',
  TEXTILES: 'Textiles',
  FOOD_PACKAGED: 'Packaged food',
  AGRICULTURE: 'Agricultural produce',
  ELECTRONICS: 'Electronics',
  FURNITURE: 'Furniture',
  BUILDING_MATERIALS: 'Building materials',
  MACHINERY_PARTS: 'Machinery parts',
  OTHER: 'Other',
}

export const shipmentStatusLabel: Record<ShipmentStatus, string> = {
  REQUESTED: 'Requested',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  PICKED_UP: 'Picked up',
  IN_TRANSIT: 'In transit',
  DELIVERED: 'Delivered',
}

export const tripStatusLabel: Record<TripStatus, string> = {
  OPEN: 'Open for bookings',
  IN_PROGRESS: 'On the road',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const ticketCategoryLabel: Record<TicketCategory, string> = {
  DAMAGED_OR_LOST: 'Goods damaged or missing',
  LATE_OR_NO_SHOW: 'Truck late or did not come',
  PAYMENT: 'Payment problem',
  BEHAVIOUR: "Someone's behaviour",
  ACCOUNT: 'My account',
  OTHER: 'Something else',
}

export const ACTIVE_SHIPMENT: ShipmentStatus[] = [
  'REQUESTED',
  'ACCEPTED',
  'PICKED_UP',
  'IN_TRANSIT',
]
export const CLOSED_SHIPMENT: ShipmentStatus[] = ['REJECTED', 'CANCELLED', 'EXPIRED']
