import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { STUDENT_ID, createWalletService } from "../data/mock";
import { SEED_CONFIRMED_ID, WALLET_FIXTURES } from "../data/mock/fixtures";
import { CancelRegistrationDialog } from "./CancelRegistrationDialog";

function renderDialog(
  overrides: Partial<
    React.ComponentProps<typeof CancelRegistrationDialog>
  > = {},
) {
  const service = overrides.service ?? createWalletService("happy");
  const registration =
    overrides.registration ??
    WALLET_FIXTURES.find(
      (r) => r.studentId === STUDENT_ID && r.detail.status === "CONFIRMED",
    )!.detail;
  const props = {
    open: true,
    studentId: STUDENT_ID,
    registration,
    service,
    onClose: vi.fn(),
    onCanceled: vi.fn(),
    onReconciled: vi.fn(),
    onSessionExpired: vi.fn(),
    ...overrides,
  };
  return {
    ...render(
      <LocaleProvider>
        <CancelRegistrationDialog {...props} />
      </LocaleProvider>,
    ),
    props,
  };
}

describe("CancelRegistrationDialog", () => {
  it("submits cancellation and invokes onCanceled", async () => {
    const { props } = renderDialog();
    fireEvent.change(screen.getByLabelText(/cancellation reason/i), {
      target: { value: "  Schedule conflict  " },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /confirm cancellation/i }),
    );

    await waitFor(() => {
      expect(props.onCanceled).toHaveBeenCalledTimes(1);
    });
    expect(props.onCanceled.mock.calls[0][0].status).toBe("CANCELED");
  });

  it("blocks submission when reason exceeds 1000 trimmed characters", () => {
    const { props } = renderDialog();
    fireEvent.change(screen.getByLabelText(/cancellation reason/i), {
      target: { value: "a".repeat(1001) },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /confirm cancellation/i }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/1000/);
    expect(props.onCanceled).not.toHaveBeenCalled();
  });

  it("preserves reason and shows retryable error on transient failure", async () => {
    const service = createWalletService("unavailable");
    renderDialog({ service });

    const textarea = screen.getByLabelText(/cancellation reason/i);
    fireEvent.change(textarea, { target: { value: "Keep this reason" } });
    fireEvent.click(
      screen.getByRole("button", { name: /confirm cancellation/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /temporary service error/i,
      );
    });
    expect(textarea).toHaveValue("Keep this reason");
  });
});
