import { describe, expect, it } from "vitest";
import {
  ORDER_SOURCE_LABELS,
  SETTLEMENT_STATUS_LABELS,
  displayOrderStatus,
  formatOrderDate,
  isDeliveryReport,
  isOrderOnDispatch,
  orderDisplayDate,
  type VendorOrder,
} from "./types.ts";

const externalOrder = {
  id: "o1",
  publicReference: "EXT-1",
  source: "EXTERNAL_PARTNER",
  partnerId: "partner-gig",
  partnerName: "GIG",
  status: "RECORDED",
  paymentStatus: "UNPAID",
  deliveryStatus: "RECORDED",
} as VendorOrder;

describe("external partner orders", () => {
  it("labels every order source, including external partner", () => {
    expect(ORDER_SOURCE_LABELS.EXTERNAL_PARTNER).toBe(
      "Delivery report (Pepsa-sent)",
    );
    expect(ORDER_SOURCE_LABELS.VENDOR_DIRECT).toBe("In-house");
    expect(ORDER_SOURCE_LABELS.CUSTOMER_LINK).toBe("Customer link");
  });

  it("shows the business occurredAt date, falling back to createdAt", () => {
    const dated = {
      ...externalOrder,
      occurredAt: "2026-12-28T08:15:00.000Z",
      createdAt: "2026-12-30T14:10:00.000Z",
    } as VendorOrder;
    expect(orderDisplayDate(dated)).toBe("2026-12-28T08:15:00.000Z");
    expect(formatOrderDate(dated)).toContain("28 Dec 2026");
    expect(formatOrderDate(dated)).toContain("WAT");
    const undated = {
      ...externalOrder,
      occurredAt: null,
      createdAt: "2026-12-30T14:10:00.000Z",
    } as VendorOrder;
    expect(orderDisplayDate(undated)).toBe("2026-12-30T14:10:00.000Z");
  });

  it("Pepsa-sent parcels are a delivery report, presented as delivered", () => {
    expect(isDeliveryReport(externalOrder)).toBe(true);
    expect(isOrderOnDispatch(externalOrder)).toBe(false);
    expect(displayOrderStatus(externalOrder)).toBe("DELIVERED");
    expect(
      isDeliveryReport({
        ...externalOrder,
        source: "CUSTOMER_LINK",
      } as VendorOrder),
    ).toBe(false);
    expect(SETTLEMENT_STATUS_LABELS.SETTLED).toBe("Settled");
    expect(SETTLEMENT_STATUS_LABELS.UNSETTLED).toBe("Not settled");
  });
});
