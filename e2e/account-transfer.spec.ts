import { expect, test, type Page } from "@playwright/test";

type TransferPayload = Record<string, unknown>;

async function mockAccountApi(page: Page, transfers: TransferPayload[]) {
  await page.route("http://localhost:3000/api/v1/**", async (route) => {
    const url = route.request().url();
    if (url.endsWith("/auth/refresh"))
      return route.fulfill({ json: { accessToken: "token" } });
    if (url.endsWith("/auth/me"))
      return route.fulfill({
        json: {
          id: "actor",
          tenantId: "tenant",
          email: "owner@example.com",
          name: "Owner",
          permissions: ["*"],
          vendor: {
            id: "tenant",
            businessName: "Zuma Express",
            type: "COMPANY",
            status: "APPROVED",
          },
        },
      });
    if (url.endsWith("/account/wallet"))
      return route.fulfill({
        json: {
          wallet: {
            user_id: "user",
            wallet_id: "wallet",
            balance: "5000.00",
            currency: "NGN",
            settlement_wallet_id: "settlement",
            account: {
              account_number: "5030000116",
              account_name: "Zuma Express",
              bank_name: "9PSB",
              status: "active",
            },
          },
          provisioning: "ACTIVE",
        },
      });
    if (url.includes("/account/wallet/statement"))
      return route.fulfill({ json: { data: [], next_cursor: null } });
    if (url.endsWith("/account/banks"))
      return route.fulfill({
        json: [
          { code: "044", name: "Access Bank", long_code: "044" },
          { code: "058", name: "Guaranty Trust Bank", long_code: "058" },
          {
            code: "120001",
            name: "9 Payment Service Bank",
            long_code: "120001",
          },
        ],
      });
    if (
      url.endsWith("/account/account-enquiry") ||
      url.endsWith("/account/internal-account-enquiry")
    )
      return route.fulfill({
        json: {
          account_number: "0123456789",
          bank_code: "044",
          bank_name: "Access Bank",
          account_name: "Ada Recipient",
        },
      });
    if (url.endsWith("/account/pin/verify"))
      return route.fulfill({ json: { challengeToken: "challenge" } });
    if (url.endsWith("/account/transfers")) {
      transfers.push(route.request().postDataJSON() as TransferPayload);
      return route.fulfill({ json: { status: "successful" } });
    }
    return route.fulfill({ json: {} });
  });
}

async function openTransfer(page: Page) {
  await page.goto("/account?view=wallet");
  await page.getByRole("button", { name: "Transfer out" }).click();
  await expect(
    page.getByRole("button", { name: /To other banks/ }),
  ).toBeVisible();
}

async function authorize(page: Page) {
  await page.getByRole("button", { name: "Confirm & enter PIN" }).click();
  await page.locator('input[autocomplete="one-time-code"]').fill("1234");
  await page.getByRole("button", { name: "Authorize" }).click();
  await expect(
    page.getByRole("button", { name: "Transfer out" }),
  ).toBeVisible();
}

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
]) {
  test.describe(`${viewport.name} viewport`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: viewport.name === "mobile",
    });

    test("selecting a bank keeps the account number and the modal open", async ({
      page,
    }) => {
      const transfers: TransferPayload[] = [];
      await mockAccountApi(page, transfers);
      await openTransfer(page);
      await page.getByRole("button", { name: /To other banks/ }).click();

      const account = page.getByPlaceholder("10-digit account number");
      await account.fill("0123456789");
      await page.getByPlaceholder("Search bank name").fill("Access");
      await page.getByRole("button", { name: /Access Bank/ }).click();

      // Regression: the bank tap used to dismiss the modal on mobile,
      // whose close handler reset the whole form.
      await expect(page.getByText("To other bank")).toBeVisible();
      await expect(account).toHaveValue("0123456789");
      await expect(page.getByText("Access Bank")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Continue" }),
      ).toBeEnabled();
    });
  });
}

test.describe("mobile viewport", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("external transfer sends trimmed narration", async ({ page }) => {
    const transfers: TransferPayload[] = [];
    await mockAccountApi(page, transfers);
    await openTransfer(page);
    await page.getByRole("button", { name: /To other banks/ }).click();
    await page.getByPlaceholder("10-digit account number").fill("0123456789");
    await page.getByRole("button", { name: /Access Bank/ }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByPlaceholder("0.00").fill("500");
    const narration = page.getByPlaceholder("What's this transfer for?");
    await expect(narration).toHaveAttribute("maxlength", "140");
    await narration.fill("  School fees  ");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByText("Narration")).toBeVisible();
    await expect(page.getByText("School fees")).toBeVisible();
    await authorize(page);

    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toMatchObject({
      scope: "external",
      amountMinor: 50000,
      narration: "School fees",
    });
  });

  test("internal transfer with blank narration omits the key", async ({
    page,
  }) => {
    const transfers: TransferPayload[] = [];
    await mockAccountApi(page, transfers);
    await openTransfer(page);
    await page.getByRole("button", { name: /Pepsa to Pepsa/ }).click();
    await page.getByPlaceholder("10-digit account number").fill("5030000116");
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByPlaceholder("0.00").fill("250");
    await expect(
      page.getByPlaceholder("What's this transfer for?"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await authorize(page);

    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toMatchObject({ scope: "internal" });
    // Pepsa Pay rejects an empty-string narration; blank must be absent.
    expect(transfers[0]).not.toHaveProperty("narration");
  });
});

test("internal transfer sends narration", async ({ page }) => {
  const transfers: TransferPayload[] = [];
  await mockAccountApi(page, transfers);
  await openTransfer(page);
  await page.getByRole("button", { name: /Pepsa to Pepsa/ }).click();
  await page.getByPlaceholder("10-digit account number").fill("5030000116");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByPlaceholder("0.00").fill("250");
  await page
    .getByPlaceholder("What's this transfer for?")
    .fill("Dispatch payout");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Dispatch payout")).toBeVisible();
  await authorize(page);

  expect(transfers).toHaveLength(1);
  expect(transfers[0]).toMatchObject({
    scope: "internal",
    narration: "Dispatch payout",
  });
});
