import { expect, test } from "@playwright/test";

test.describe("Payment History (MOCK)", () => {
  test("student views payment history, loads more, filters, opens detail, and checks mobile overflow", async ({
    page,
  }) => {
    await page.goto("/login?next=/payments");
    await page.getByLabel("Email", { exact: true }).fill("linh@example.test");
    await page.getByLabel("Password", { exact: true }).fill("UniHubDemo1!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/payments$/);
    await expect(
      page.getByRole("heading", { name: "Payment History" }),
    ).toBeVisible();
    await expect(
      page.getByText("Applied AI Systems & Prompt Engineering Lab"),
    ).toBeVisible();
    await expect(page.locator(".wallet-card")).toHaveCount(3);

    // Load more
    await page.getByRole("button", { name: "Load more" }).click();
    await expect(page.locator(".wallet-card")).toHaveCount(6);

    // Filter by Completed
    await page.getByRole("button", { name: "Completed" }).click();
    await expect(page).toHaveURL(/\/payments\?status=COMPLETED/);
    await expect(page.locator(".wallet-card")).toHaveCount(3);

    // Open detail and return
    await page.locator(".wallet-card-link").first().click();
    await expect(page).toHaveURL(/\/payments\/[0-9a-f-]+$/i);
    await expect(
      page.getByRole("heading", { name: "Payment Details" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "View registration" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Back to Payment History" }).click();
    await expect(page).toHaveURL(/\/payments/);
    await expect(
      page.getByRole("button", { name: "Completed" }),
    ).toHaveAttribute("aria-pressed", "true");

    // Check mobile viewports for zero horizontal overflow
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // Unknown / malformed payment ID
    await page.goto("/payments/not-a-uuid");
    await expect(
      page.getByRole("heading", { name: "Payment unavailable" }),
    ).toBeVisible();
  });
});
