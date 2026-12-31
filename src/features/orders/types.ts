export interface OrderLocationRecord {
  address: string;
  city: string;
  state: string;
  country?: string;
  postalCode?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  normalizedAddress?: string;
  placeId?: string;
}

export interface CheckoutDetails {
  dynamicAccountNumber: string;
  bankName: string;
  expiresAt: string;
}
export interface VendorOrder {
  id: string;
  publicReference: string;
  source: "VENDOR_DIRECT" | "CUSTOMER_LINK" | "EXTERNAL_PARTNER";
  partnerId?: string;
  partnerName?: string;
  externalReference?: string;
  generationBatchId?: string;
  /** Business date/time for Pepsa-sent parcels (UTC instant). */
  occurredAt?: string | null;
  /**
   * Presentation kind from the API: EXTERNAL_PARTNER rows are a delivery
   * report of parcels Pepsa sent to the vendor's rider, not customer orders.
   */
  recordKind?: "CUSTOMER_ORDER" | "DELIVERY_REPORT";
  isCustomerOrder?: boolean;
  presentationStatus?: string;
  sentBy?: string;
  riderName?: string | null;
  settlementStatus?: "UNSETTLED" | "PENDING_SETTLEMENT" | "SETTLED" | null;
  settlementId?: string | null;
  status: string;
  paymentStatus: string;
  orderType: string;
  handling: string;
  mobilityMethod?: string;
  itemDescription: string;
  parcelMetadata?: {
    category?: string;
    description?: string;
    handling?: string;
    declaredValue?: number;
    dimensionsCm?: { length?: number; width?: number; height?: number };
    weightKg?: number;
    quantity?: number;
    inspectionConsent?: boolean;
    deliveryOption?: "hub" | "last_mile";
  };
  distanceMetres?: number | null;
  amountMinor?: number;
  currency: string;
  sender: { name: string; phone: string; email?: string };
  receiver: { name: string; phone: string; email?: string };
  pickup: OrderLocationRecord;
  delivery: OrderLocationRecord;
  deliveryStatus: string;
  checkout?: CheckoutDetails;
  batchItem?: { batchId: string } | null;
  manifestItems?: Array<{ id: string }>;
  dispatchItems?: Array<{
    dispatchId: string;
    dispatch?: {
      id: string;
      status: string;
      publicReference: string;
      mode: string;
    };
  }>;
  createdAt: string;
}

export const ORDER_SOURCE_LABELS: Record<VendorOrder["source"], string> = {
  VENDOR_DIRECT: "In-house",
  CUSTOMER_LINK: "Customer link",
  EXTERNAL_PARTNER: "Delivery report (Pepsa-sent)",
};

/** M5 fulfilment projected onto order.deliveryStatus (not VendorOrderStatus). */
export const ORDER_FULFILLMENT_STATUSES = [
  "PENDING_MATCH",
  "PAIRED",
  "PICKED_UP",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
] as const;

/** Pepsa-sent parcel (delivery report), never the vendor's customer order. */
export function isDeliveryReport(order: VendorOrder): boolean {
  return order.recordKind
    ? order.recordKind === "DELIVERY_REPORT"
    : order.source === "EXTERNAL_PARTNER";
}

export const SETTLEMENT_STATUS_LABELS: Record<string, string> = {
  UNSETTLED: "Not settled",
  PENDING_SETTLEMENT: "Settlement pending",
  SETTLED: "Settled",
};

export function displayOrderStatus(order: VendorOrder): string {
  // A Pepsa-sent parcel is presented as delivered, not RECORDED.
  if (isDeliveryReport(order)) return order.presentationStatus ?? "DELIVERED";
  const linked = order.dispatchItems?.[0]?.dispatch?.status;
  if (linked) return linked;
  if (
    (ORDER_FULFILLMENT_STATUSES as readonly string[]).includes(
      order.deliveryStatus,
    )
  )
    return order.deliveryStatus;
  return order.status;
}

export function isOrderOnDispatch(order: VendorOrder): boolean {
  return Boolean(
    order.dispatchItems?.length ||
      (ORDER_FULFILLMENT_STATUSES as readonly string[]).includes(
        order.deliveryStatus,
      ),
  );
}
export interface OrderListResponse {
  items: VendorOrder[];
  total: number;
  page: number;
  pageSize: number;
}
export interface PricingSetting {
  pricePerKmMinor: number | null;
  currency: string;
  tiers: Array<{
    tierNumber: number;
    minMetres: number;
    maxMetres: number;
    discountBps: number;
  }>;
}
export interface PublicVendor {
  publicSlug: string;
  businessName: string;
  phone: string;
  email: string;
  tagline?: string;
  description?: string;
}
export interface PricingQuote {
  publicReference: string;
  pickup: { normalizedAddress: string };
  delivery: { normalizedAddress: string };
  distanceMetres: number;
  durationSeconds: number;
  pricePerKmMinor: number;
  discountBps: number;
  baseAmountMinor: number;
  finalAmountMinor: number;
  currency: string;
  expiresAt: string;
  pricingInput?: {
    deliveryType?: "last_mile" | "interstate";
    deliveryOption?: "hub" | "last_mile";
  };
  deliveryOption?: "hub" | "last_mile";
  interstateMessage?: string;
  interstateBreakdown?: {
    deliveryOption?: "hub" | "last_mile";
    hubCollectionOnly?: boolean;
    interstateMessage?: string;
    lastMileCharge?: number;
    pricePerKg?: number;
    originZone?: string;
    destinationZone?: string;
    insuranceCharge?: number;
  };
}

/** Date shown to vendors: business date for Pepsa-sent parcels, else creation. */
export function orderDisplayDate(order: VendorOrder): string {
  return order.occurredAt ?? order.createdAt;
}

export function formatOrderDate(order: VendorOrder): string {
  const date = new Date(orderDisplayDate(order));
  if (Number.isNaN(date.getTime())) return "—";
  return `${new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)} WAT`;
}

/** Distance label: unknown distance is —, never a fake 0 km. */
export function formatDistanceMetres(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "—";
  return `${(value / 1000).toLocaleString()} km`;
}
