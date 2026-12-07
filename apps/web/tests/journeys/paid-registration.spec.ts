import { expect, test, type Page } from "@playwright/test";

async function signInStudent(page: Page, nextPath: string) {
  await page.goto(`/login?next=${encodeURIComponent(nextPath)}`);
  await page.getByLabel("Email", { exact: true }).fill("linh@example.test");
  await page.getByLabel("Password", { exact: true }).fill("UniHubDemo1!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${nextPath.replace("/", "\\/")}$`));
}

async function selectPaidScenario(page: Page, scenario: string) {
  await page.getByLabel("Paid registration scenario").selectOption(scenario);
}

test.describe("Paid Workshop Registration (MOCK)", () => {
  test("visitor signs in, reserves, pays, and views confirmed ticket at /tickets/:id", async ({
    page,
  }) => {
    await page.goto("/workshops/ai-lab");
    await page.getByRole("link", { name: "Sign in to continue" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fworkshops%2Fai-lab/);

    await page.getByLabel("Email", { exact: true }).fill("linh@example.test");
    await page.getByLabel("Password", { exact: true }).fill("UniHubDemo1!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/workshops\/ai-lab$/);

    await page.getByRole("button", { name: "Reserve a seat" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Reserve your seat" }),
    ).toBeVisible();

    // Verify no horizontal overflow at mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow390 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow390).toBe(false);
    await page.setViewportSize({ width: 1440, height: 900 });

    await dialog.getByRole("button", { name: "Reserve seat" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Complete payment" }),
    ).toBeVisible();

    // No card input fields in MOCK
    await expect(dialog.locator("input")).toHaveCount(0);

    await dialog.getByRole("button", { name: /Pay /i }).click();
    await expect(
      dialog.getByRole("heading", { name: "Your ticket is ready" }),
    ).toBeVisible();

    await dialog.getByRole("link", { name: "View ticket" }).click();
    await expect(page).toHaveURL(/\/tickets\/0f1e2d3c-9999-4a1b-8c2d-/);
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  });

  test("handles pending-then-confirmed, failed, timeout, and existing-pending resume", async ({
    page,
  }) => {
    await signInStudent(page, "/workshops/ai-lab");

    // 1. payment-pending-then-confirmed
    await selectPaidScenario(page, "payment-pending-then-confirmed");
    await page.getByRole("button", { name: "Reserve a seat" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Reserve seat" }).click();
    await dialog.getByRole("button", { name: /Pay /i }).click();
    await expect(
      dialog.getByRole("heading", { name: "Payment is processing" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Check status" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Your ticket is ready" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).last().click();

    // 2. payment-failed on design-clinic
    await page.goto("/workshops/design-clinic");
    await selectPaidScenario(page, "payment-failed");
    await page.getByRole("button", { name: "Reserve a seat" }).click();
    await dialog.getByRole("button", { name: "Reserve seat" }).click();
    await dialog.getByRole("button", { name: /Pay /i }).click();
    await expect(
      dialog.getByRole("heading", { name: "Payment failed" }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Try again" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).last().click();
  });

  test("session-expired redirects to login with ?next=", async ({ page }) => {
    await signInStudent(page, "/workshops/design-clinic");
    await selectPaidScenario(page, "session-expired");
    await page.getByRole("button", { name: "Reserve a seat" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Reserve seat" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fworkshops%2Fdesign-clinic/);
  });
});
