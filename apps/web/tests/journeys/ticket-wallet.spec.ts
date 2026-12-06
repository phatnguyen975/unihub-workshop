import { expect, test } from "@playwright/test";

test.describe("Ticket Wallet (MOCK)", () => {
  test("student views wallet, switches tabs, opens detail, and downloads QR", async ({
    page,
  }) => {
    await page.goto("/login?next=/tickets");
    await page.getByLabel("Email", { exact: true }).fill("linh@example.test");
    await page.getByLabel("Password", { exact: true }).fill("UniHubDemo1!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/tickets$/);
    const upcomingTab = page.getByRole("tab", { name: /Upcoming/i });
    const pastTab = page.getByRole("tab", { name: /Past/i });
    await expect(upcomingTab).toHaveAttribute("aria-selected", "true");
    await expect(upcomingTab).toContainText("5");
    await expect(pastTab).toContainText("2");

    // Verify centering at desktop 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    const box1440 = await page.locator(".wallet-page").boundingBox();
    expect(box1440).not.toBeNull();
    if (box1440) {
      const leftOffset = box1440.x;
      const rightOffset = 1440 - (box1440.x + box1440.width);
      expect(Math.abs(leftOffset - rightOffset)).toBeLessThanOrEqual(1);
    }

    // Switch to Past with keyboard
    await upcomingTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(pastTab).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByText("Collaborative Git Workflows & Code Review"),
    ).toBeVisible();

    // Switch back to Upcoming and open confirmed detail
    await pastTab.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(upcomingTab).toHaveAttribute("aria-selected", "true");
    await page.getByText("Design Sprint & Rapid Prototyping").click();
    await expect(page).toHaveURL(
      /\/tickets\/0f1e2d3c-1111-4a1b-8c2d-000000000001$/,
    );

    const qrImg = page.getByRole("img", {
      name: /Entrance QR ticket for Design Sprint & Rapid Prototyping/i,
    });
    await expect(qrImg).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download QR/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      "unihub-ticket-0f1e2d3c-1111-4a1b-8c2d-000000000001.png",
    );

    // Check no horizontal overflow at 320px
    await page.setViewportSize({ width: 320, height: 720 });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
