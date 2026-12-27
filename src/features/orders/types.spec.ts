import { describe, expect, it } from "vitest";
import {
  ORDER_SOURCE_LABELS,
  displayOrderStatus,
  isOrderOnDispatch,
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
    expect(ORDER_SOURCE_LABELS.EXTERNAL_PARTNER).toBe("External partner");
    expect(ORDER_SOURCE_LABELS.VENDOR_DIRECT).toBe("In-house");
    expect(ORDER_SOURCE_LABELS.CUSTOMER_LINK).toBe("Customer link");
  });

  it("record-only external orders are not on dispatch and show RECORDED", () => {
    expect(isOrderOnDispatch(externalOrder)).toBe(false);
    expect(displayOrderStatus(externalOrder)).toBe("RECORDED");
  });
});
