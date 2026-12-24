import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MemoryRouter } from "react-router";
import { Shell } from "./Shell";
import { organizationDisplayName } from "./organizationDisplayName";
import { IdentityProvider, AccessController } from "@/features/identity";
import {
  createMockIdentity,
  MockAccountSettingsService,
} from "@/features/identity/data/mock/index";
import { LocaleProvider } from "@/shared/ui/locale";
async function organizer(path: string) {
  const service = createMockIdentity({ delay: async () => {} });
  const controller = new AccessController(service, () => {});
  await controller.login("minh@example.test", "UniHubDemo1!");
  render(
    <MemoryRouter initialEntries={[path]}>
      <LocaleProvider>
        <IdentityProvider controller={controller}>
          <Shell>
            <h1>Content</h1>
          </Shell>
        </IdentityProvider>
      </LocaleProvider>
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Account" });
}
describe("organizer shell boundaries", () => {
  it("shows a temporary organization name instead of a UUID", () => {
    expect(
      organizationDisplayName("550e8400-e29b-41d4-a716-446655440000"),
    ).toBe("Career Development Center");
    expect(organizationDisplayName("Career Development Center")).toBe(
      "Career Development Center",
    );
    expect(organizationDisplayName(null)).toBe("");
  });

  it("does not wrap public home in the management sidebar", async () => {
    await organizer("/");
    expect(document.querySelector(".sidebar")).toBeNull();
  });
  it("does not wrap public workshop browsing in the management sidebar", async () => {
    await organizer("/workshops");
    expect(document.querySelector(".sidebar")).toBeNull();
  });
  it("provides a management entry and header menu only in workspace", async () => {
    await organizer("/organizer/workshops");
    expect(
      screen.getByRole("button", { name: "Open workshop navigation" }),
    ).toBeInTheDocument();
    const organizationLabels = screen.getAllByText("Career Development Center");
    expect(organizationLabels.length).toBeGreaterThan(0);
    expect(
      organizationLabels.every(
        (element) => element.textContent === "Career Development Center",
      ),
    ).toBe(true);
  });
});

it("keeps the staff workspace entry in the avatar popup rather than the header navigation", async () => {
  const service = createMockIdentity({ delay: async () => {} });
  const controller = new AccessController(service, () => {});
  await controller.login("an@example.test", "UniHubDemo1!");
  render(
    <MemoryRouter initialEntries={["/staff/workshops"]}>
      <LocaleProvider>
        <IdentityProvider controller={controller}>
          <Shell>
            <h1>Content</h1>
          </Shell>
        </IdentityProvider>
      </LocaleProvider>
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Account" });
  expect(
    document.querySelector('.product-nav a[href="/staff/workshops"]'),
  ).not.toBeNull();
});

it("shows the uploaded avatar image in the header account control", async () => {
  const service = createMockIdentity({ delay: async () => {} });
  const settings = new MockAccountSettingsService();
  const controller = new AccessController(service, () => {}, settings);
  await controller.login("linh@example.test", "UniHubDemo1!");
  const snapshot = controller.getSnapshot();
  if (snapshot.kind !== "authenticated") throw new Error("not authenticated");
  const updated = await settings.uploadAvatar(
    snapshot.identity,
    new File(["avatar"], "avatar.png", { type: "image/png" }),
  );
  controller.updateIdentityAvatar(updated.avatarUrl);
  render(
    <MemoryRouter initialEntries={["/workshops"]}>
      <LocaleProvider>
        <IdentityProvider controller={controller}>
          <Shell>
            <h1>Content</h1>
          </Shell>
        </IdentityProvider>
      </LocaleProvider>
    </MemoryRouter>,
  );
  const accountButton = await screen.findByRole("button", {
    name: "Account",
  });
  await waitFor(() =>
    expect(accountButton.querySelector("img")).not.toBeNull(),
  );
  expect(accountButton.querySelector("img")).toHaveAttribute(
    "src",
    updated.avatarUrl ?? "",
  );
});
