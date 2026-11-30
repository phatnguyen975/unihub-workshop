async (page) => {
  const assert = (ok, msg) => {
    if (!ok) throw new Error(msg);
  };
  const fill = async (email = "student@example.test") => {
    await page.getByLabel("Full name").fill("Linh Nguyen");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("StrongPass1!");
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
  };
  const wait = async (text) => {
    await page.getByText(text, { exact: false }).first().waitFor();
  };
  const reset = async () => {
    await page.getByRole("button", { name: "Reset", exact: true }).click();
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await wait("Enter your full name.");
  await fill();
  await wait("Enter the 6-digit code sent to");
  await page.getByLabel("Verification code").fill("084201");
  await page.getByRole("button", { name: "Send a new code" }).click();
  await wait("A new code was requested");
  await page.getByLabel("Verification code").fill("084201");
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await wait("This code is invalid or expired");
  await page.getByLabel("Verification code").fill("527190");
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await wait("Your account is ready");
  await page.getByRole("link", { name: "Continue to sign in" }).click();
  await wait("Welcome back");
  await page.getByLabel("Password", { exact: true }).fill("StrongPass1!");
  await page.locator("#form button.btn").click();
  await wait("You are signed in");
  await reset();
  await fill("expired@example.test");
  await wait("Enter the 6-digit code sent to");
  await page.getByRole("button", { name: "Advance 16 minutes" }).click();
  await page.getByLabel("Verification code").fill("084201");
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await wait("This code is invalid or expired");
  await page.getByRole("button", { name: "Activate in another tab" }).click();
  await page.getByRole("button", { name: "Send a new code" }).click();
  await wait("This account is already active");
  await reset();
  await page.getByLabel("Service scenario").selectOption("offline");
  await fill("offline@example.test");
  await page.locator(".notice.error").waitFor();
  await page.getByLabel("Service scenario").selectOption("normal");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await wait("Enter the 6-digit code sent to");
  await page.getByRole("button", { name: "Language" }).click();
  await page.locator("[data-lang=vi]").click();
  await page.getByRole("button", { name: "Switch appearance" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const width of [320, 390, 650, 651, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const size = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    assert(
      size.scroll <= size.client,
      "overflow at " + width + " " + JSON.stringify(size),
    );
  }
  console.log(
    "PASS validation, create, resend replacement, activation, expiry, active race, offline retry, VI dark and six viewport overflow checks",
  );
};
