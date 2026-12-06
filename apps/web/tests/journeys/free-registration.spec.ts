import { expect, test } from "@playwright/test";

test.describe("Free Workshop Registration (MOCK)", () => {
  test("visitor signs in, registers for free workshop, and views confirmed ticket", async ({
    page,
  }) => {
    await page.goto("/workshops/design-systems");
    await page.getByRole("link", { name: "Sign in to continue" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fworkshops%2Fdesign-systems/);

    await page.getByLabel("Email", { exact: true }).fill("linh@example.test");
    await page.getByLabel("Password", { exact: true }).fill("UniHubDemo1!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/workshops\/design-systems$/);
    const registerBtn = page.getByRole("button", { name: "Register for free" });
    await expect(registerBtn).toBeVisible();

    await registerBtn.click();
    const dialog = page.getByRole("dialog", {
      name: "Confirm free registration",
    });
    await expect(dialog).toBeVisible();

    // Verify no horizontal overflow at mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow390 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow390).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await dialog.getByRole("button", { name: "Confirm registration" }).click();

    await expect(
      page.getByRole("heading", { name: "Registration confirmed" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "View ticket" }).click();
    await expect(page).toHaveURL(/\/tickets\/0f1e2d3c-9999-4a1b-8c2d-/);
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  });

  test("paid workshop shows preview notice and Escape closes dialog", async ({
    page,
  }) => {
    await page.goto("/login?next=/workshops/ai-lab");
    await page.getByLabel("Email", { exact: true }).fill("linh@example.test");
    await page.getByLabel("Password", { exact: true }).fill("UniHubDemo1!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/workshops\/ai-lab$/);
    await expect(
      page.getByText("Paid registration is not available yet."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Register for free" }),
    ).toHaveCount(0);

    await page.goto("/workshops/design-systems");
    await page.getByRole("button", { name: "Register for free" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
