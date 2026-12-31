import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import OperationsPage from "./OperationsPage.tsx";

const parcel = {
  id: "ext-1",
  publicReference: "EXT-ABC",
  source: "EXTERNAL_PARTNER",
  recordKind: "DELIVERY_REPORT",
  isCustomerOrder: false,
  presentationStatus: "DELIVERED",
  sentBy: "Pepsa",
  partnerId: "partner-gig",
  partnerName: "GIG",
  externalReference: "GIG-1",
  riderName: "Ada Rider",
  settlementStatus: "SETTLED",
  status: "RECORDED",
  paymentStatus: "PAID",
  deliveryStatus: "RECORDED",
  amountMinor: 150_000,
  distanceMetres: 12_500,
  currency: "NGN",
  occurredAt: "2026-12-28T08:15:00.000Z",
  createdAt: "2026-12-30T14:10:00.000Z",
  sender: { name: "GIG", phone: "" },
  receiver: { name: "External partner delivery", phone: "" },
  pickup: { address: "", city: "", state: "" },
  delivery: { address: "", city: "", state: "" },
  orderType: "external_partner",
  handling: "GENERAL",
  itemDescription: "GIG external order",
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

describe("OperationsPage delivery report", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows Pepsa-sent parcels separately with partner, rider, date, amount and settlement", async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.includes("/orders?source=EXTERNAL_PARTNER"))
        return json({ items: [parcel], total: 1, page: 1, pageSize: 20 });
      if (url.includes("/orders/ext-1")) return json(parcel);
      if (url.includes("/dispatches/summary"))
        return json({
          totalDispatch: 0,
          activeBatches: 0,
          activeDispatchers: 0,
          totalRevenueMinor: 0,
          totalEarningsMinor: 0,
          statusCounts: [],
          currency: "NGN",
        });
      return json({ items: [], total: 0, page: 1, pageSize: 20 });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/operations?view=delivery-report"]}>
          <OperationsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Parcels sent by Pepsa")).toBeVisible();
    expect(await screen.findByText("EXT-ABC")).toBeVisible();
    expect(screen.getByText("GIG")).toBeVisible();
    expect(screen.getByText("12.5 km")).toBeVisible();
    expect(screen.getByText(/last 30 days by default/)).toBeVisible();
    expect(screen.getByText("Ada Rider")).toBeVisible();
    expect(screen.getByText(/28 Dec 2026/)).toBeVisible();
    expect(screen.getByText("₦1,500.00")).toBeVisible();
    expect(screen.getByText("Settled")).toBeVisible();
    expect(screen.getAllByText("Delivered").length).toBeGreaterThan(1);
    expect(screen.queryByText("RECORDED")).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).includes("/orders?source=EXTERNAL_PARTNER"),
      ),
    ).toBe(true);

    fireEvent.click(screen.getByText("EXT-ABC"));
    expect(
      await screen.findByText(/not one of your customer orders/),
    ).toBeVisible();
    expect(screen.getByText("Sent by Pepsa via GIG")).toBeVisible();
    expect(
      screen.queryByText("External partner delivery"),
    ).not.toBeInTheDocument();
  });
});
