import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import OpenDispatchPage from "./OpenDispatchPage.tsx";

const base = {
  status: "ACCEPTED",
  paymentStatus: "PAID",
  deliveryStatus: "INSTANT",
  orderType: "mail_parcel",
  handling: "GENERAL",
  itemDescription: "Parcel",
  amountMinor: 200_000,
  currency: "NGN",
  sender: { name: "Sender", phone: "0800" },
  receiver: { name: "Receiver", phone: "0801" },
  pickup: { address: "1 A St", city: "Lagos", state: "Lagos" },
  delivery: { address: "2 B St", city: "Ibadan", state: "Oyo" },
  createdAt: "2026-12-30T10:00:00.000Z",
};

describe("OpenDispatchPage customer orders", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("never lists Pepsa-sent parcels as customer orders", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              items: [
                {
                  ...base,
                  id: "o1",
                  publicReference: "ORD-1",
                  source: "CUSTOMER_LINK",
                  recordKind: "CUSTOMER_ORDER",
                },
                {
                  ...base,
                  id: "ext-1",
                  publicReference: "EXT-ABC",
                  source: "EXTERNAL_PARTNER",
                  recordKind: "DELIVERY_REPORT",
                  partnerName: "GIG",
                  status: "RECORDED",
                  deliveryStatus: "RECORDED",
                  occurredAt: "2026-12-28T08:15:00.000Z",
                },
              ],
              total: 2,
              page: 1,
              pageSize: 100,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/open-dispatch?view=customer-orders"]}>
          <OpenDispatchPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("ORD-1")).toBeVisible();
    expect(screen.queryByText("EXT-ABC")).not.toBeInTheDocument();
    expect(screen.queryByText("External partner")).not.toBeInTheDocument();
    expect(screen.getByText(/not customer\s+orders/)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Delivery Report" }),
    ).toHaveAttribute("href", "/operations?view=delivery-report");
  });
});
