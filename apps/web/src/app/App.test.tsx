import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, it, expect } from "vitest";
import App from "./App";
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
describe("access application", () => {
  it("keeps registration drafts when locale and theme change", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(screen.getByLabelText("Full name"), "Draft Student");
    await userEvent.type(screen.getByLabelText("Email"), "draft@example.test");
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Switch appearance" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Language" }));
    await userEvent.click(screen.getByRole("button", { name: "Vietnamese" }));
    expect(screen.getByLabelText("Họ và tên")).toHaveValue("Draft Student");
    expect(screen.getByLabelText("Địa chỉ email")).toHaveValue(
      "draft@example.test",
    );
    expect(screen.getByLabelText("Mật khẩu", { exact: true })).toHaveValue(
      "StrongPass1!",
    );
  });

  it("carries a safe workshop intent through signup, activation, and sign-in without booking", async () => {
    window.history.replaceState(
      {},
      "",
      "/login?next=%2Fworkshops%2Fdesign-sprint%3Fq%3Ddesign%26price%3Dfree",
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome back" });
    await userEvent.click(screen.getByRole("link", { name: "Create account" }));
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(screen.getByLabelText("Full name"), "Journey Student");
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t04-journey@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByLabelText("Verification code");
    await userEvent.type(screen.getByLabelText("Verification code"), "084201");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    await userEvent.click(
      await screen.findByRole("link", { name: "Continue to sign in" }),
    );
    await screen.findByRole("heading", { name: "Welcome back" });
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t04-journey@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("heading", { name: /Design Sprint/ });
    expect(window.location.search).toBe("?q=design&price=free");
    expect(
      screen.getByRole("button", { name: /register for free/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders real visitor entry and recovers unknown routes", async () => {
    window.history.replaceState({}, "", "/missing");
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: /find that page/ }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("link", { name: "Back to home" }));
    expect(
      await screen.findByRole("heading", {
        name: "Your next step starts here.",
      }),
    ).toBeVisible();
  });
  it("shows a common accessible form and validates before login", async () => {
    window.history.replaceState({}, "", "/login");
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome back" });
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Password", { exact: true })).toBeVisible();
  });
  it("creates an account, verifies its leading-zero code, then signs in explicitly", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(screen.getByLabelText("Full name"), "Sam Student");
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t02-flow@example.test",
    );
    await userEvent.type(screen.getByLabelText("Password"), "StrongPass1!");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    await screen.findByRole("heading", { name: "Check your email" });
    expect(screen.getByText("t02-flow@example.test")).toBeVisible();
    await userEvent.type(screen.getByLabelText("Verification code"), "084201");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    await screen.findByRole("heading", { name: "Your account is ready" });
    expect(
      screen.getByRole("link", { name: "Continue to sign in" }),
    ).toBeVisible();

    await userEvent.click(
      screen.getByRole("link", { name: "Continue to sign in" }),
    );
    await screen.findByRole("heading", { name: "Welcome back" });
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t02-flow@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Account" }),
    );
    expect(await screen.findByText("Sam Student")).toBeVisible();
  });

  it("resends for the current email, rejects the replaced code, and accepts the newest code", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(screen.getByLabelText("Full name"), "Resend Student");
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-resend@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByLabelText("Verification code");

    await userEvent.click(
      screen.getByRole("button", { name: "Send a new code" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "A new code was requested",
    );
    expect(screen.getByLabelText("Verification code")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("Verification code"), "084201");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    expect(await screen.findByText(/invalid or expired/i)).toBeVisible();
    await userEvent.clear(screen.getByLabelText("Verification code"));
    await userEvent.type(screen.getByLabelText("Verification code"), "527190");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
  });

  it("shows the already-active outcome when another tab activated first", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(
      screen.getByLabelText("Full name"),
      "Active Race Student",
    );
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-active-race@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByLabelText("Verification code");

    await userEvent.type(
      screen.getByLabelText("Activation test email"),
      "t03-active-race@example.test",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Activate in another tab" }),
    );
    await userEvent.type(screen.getByLabelText("Verification code"), "527190");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));

    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
    expect(
      screen.getByText("This account is already active. Sign in to continue."),
    ).toBeVisible();
  });

  it("resumes after a fresh app instance only after explicit email entry and resend", async () => {
    window.history.replaceState({}, "", "/register");
    const first = render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(screen.getByLabelText("Full name"), "Resume Student");
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-resume@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByRole("heading", { name: "Check your email" });
    const priorNavigationState = window.history.state;
    first.unmount();

    window.history.replaceState(priorNavigationState, "", "/verify-email");
    render(<App />);
    await screen.findByRole("heading", { name: "Verify your email" });
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-resume@example.test",
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByLabelText("Verification code")).toBeVisible();
    expect(
      screen.queryByText(
        "A new code was requested. Use the latest code in your email.",
      ),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Send a new code" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "A new code was requested",
    );
  });

  it("offers email verification after duplicate registration and sends only on an explicit resend", async () => {
    window.history.replaceState({}, "", "/register");
    const first = render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(
      screen.getByLabelText("Full name"),
      "Duplicate Student",
    );
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-duplicate@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByLabelText("Verification code");
    first.unmount();

    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(
      screen.getByLabelText("Full name"),
      "Duplicate Student",
    );
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-duplicate@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists",
    );
    await userEvent.click(
      screen.getByRole("link", { name: "Continue to email verification" }),
    );
    await screen.findByLabelText("Verification code");
    expect(
      screen.queryByText(
        "A new code was requested. Use the latest code in your email.",
      ),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Send a new code" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "A new code was requested",
    );
  });

  it("recovers a lost registration response through a deliberate verification choice", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.selectOptions(
      screen.getByLabelText("Service scenario"),
      "create-lost",
    );
    await userEvent.type(
      screen.getByLabelText("Full name"),
      "Uncertain Student",
    );
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-create-lost@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t confirm whether your account was created",
    );
    await userEvent.click(
      screen.getByRole("link", { name: "Continue to email verification" }),
    );
    await screen.findByLabelText("Verification code");
    await userEvent.type(screen.getByLabelText("Verification code"), "084201");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
  });

  it("keeps missing-account resume recoverable without automatically sending a code", async () => {
    window.history.replaceState({}, "", "/verify-email");
    render(<App />);
    await screen.findByRole("heading", { name: "Verify your email" });
    await userEvent.type(screen.getByLabelText("Email"), "nobody@example.test");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByLabelText("Verification code");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Send a new code" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t find an account",
    );
    expect(screen.getByRole("link", { name: "Create account" })).toBeVisible();
  });

  it("shows an uncertain resend as unconfirmed and requires a deliberate retry", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(screen.getByLabelText("Full name"), "Resend Recovery");
    await userEvent.type(
      screen.getByLabelText("Email"),
      "t03-resend-lost@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByLabelText("Verification code");
    await userEvent.selectOptions(
      screen.getByLabelText("Service scenario"),
      "resend-lost",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send a new code" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t confirm the request",
    );
    expect(screen.getByLabelText("Verification code")).toHaveValue("");
    await userEvent.selectOptions(
      screen.getByLabelText("Service scenario"),
      "normal",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send a new code" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "A new code was requested",
    );
    await userEvent.type(screen.getByLabelText("Verification code"), "084201");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
  });

  it("does not report success when activation commits but its response is lost", async () => {
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Create your account" });
    await userEvent.type(
      screen.getByLabelText("Full name"),
      "Activation Recovery",
    );
    await userEvent.type(
      screen.getByLabelText("Email", { exact: true }),
      "t03-verify-lost@example.test",
    );
    await userEvent.type(
      screen.getByLabelText("Password", { exact: true }),
      "StrongPass1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await screen.findByLabelText("Verification code");
    await userEvent.selectOptions(
      screen.getByLabelText("Service scenario"),
      "verify-lost",
    );
    await userEvent.type(screen.getByLabelText("Verification code"), "084201");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t confirm activation",
    );
    expect(
      screen.getByRole("heading", { name: "Check your email" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Your account is ready" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start a new verification attempt" }),
    ).toBeVisible();
  });

  it("shows the localized continue-to-sign-in action after a password reset", async () => {
    window.history.replaceState({}, "", "/forgot-password");
    render(<App />);
    await screen.findByRole("heading", { name: "Recover your account" });
    await userEvent.type(screen.getByLabelText("Email"), "linh@example.test");
    await userEvent.click(
      screen.getByRole("button", { name: "Send reset code" }),
    );
    await screen.findByRole("heading", { name: "Check your email" });
    await userEvent.type(screen.getByLabelText("Verification code"), "376557");
    await userEvent.type(
      screen.getByLabelText("New password"),
      "NewPassword1!",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Reset password" }),
    );
    await screen.findByRole("heading", { name: "Password updated" });
    expect(
      screen.getByRole("link", { name: "Continue to sign in" }),
    ).toBeVisible();
    expect(screen.queryByText("continueSignIn")).not.toBeInTheDocument();
  });
});
