import { beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopService } from "../../services/adminContract";
import { DeleteDraftDialog } from "./DeleteDraftDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

const ID = "550e8400-e29b-41d4-a716-446655440001";

function renderDialog(
  service: AdminWorkshopService,
  onDeleted = vi.fn(),
  onClose = vi.fn(),
) {
  return render(
    <LocaleProvider>
      <DeleteDraftDialog
        target={{ id: ID, title: "Draft To Remove" }}
        service={service}
        onClose={onClose}
        onSessionExpired={vi.fn()}
        onDeleted={onDeleted}
      />
    </LocaleProvider>,
  );
}

describe("DeleteDraftDialog", () => {
  it("calls deleteDraft and notifies onDeleted on 204", async () => {
    const deleteDraft = vi.fn().mockResolvedValueOnce({ ok: true });
    const onDeleted = vi.fn();
    const onClose = vi.fn();

    renderDialog(
      {
        list: vi.fn(),
        get: vi.fn(),
        saveDraft: vi.fn(),
        deleteDraft,
        uploadMedia: vi.fn(),
        publish: vi.fn(),
        updatePublished: vi.fn(),
        reschedule: vi.fn(),
        cancel: vi.fn(),
        listAssignedStaff: vi.fn(),
        listAvailableStaff: vi.fn(),
        assignStaff: vi.fn(),
        revokeStaff: vi.fn(),
        uploadBrochure: vi.fn(),
        getBrochureSummaryJob: vi.fn(),
      },
      onDeleted,
      onClose,
    );

    expect(screen.getByText("Draft To Remove")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete draft" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(ID));
    expect(onClose).toHaveBeenCalled();
  });

  it("cancels without calling deleteDraft", async () => {
    const deleteDraft = vi.fn();
    const onClose = vi.fn();

    renderDialog(
      {
        list: vi.fn(),
        get: vi.fn(),
        saveDraft: vi.fn(),
        deleteDraft,
        uploadMedia: vi.fn(),
        publish: vi.fn(),
        updatePublished: vi.fn(),
        reschedule: vi.fn(),
        cancel: vi.fn(),
        listAssignedStaff: vi.fn(),
        listAvailableStaff: vi.fn(),
        assignStaff: vi.fn(),
        revokeStaff: vi.fn(),
        uploadBrochure: vi.fn(),
        getBrochureSummaryJob: vi.fn(),
      },
      vi.fn(),
      onClose,
    );

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deleteDraft).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("shows conflict message when workshop is no longer DRAFT", async () => {
    renderDialog({
      list: vi.fn(),
      get: vi.fn(),
      saveDraft: vi.fn(),
      deleteDraft: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, code: "conflict" }),
      uploadMedia: vi.fn(),
      publish: vi.fn(),
      updatePublished: vi.fn(),
      reschedule: vi.fn(),
      cancel: vi.fn(),
      listAssignedStaff: vi.fn(),
      listAvailableStaff: vi.fn(),
      assignStaff: vi.fn(),
      revokeStaff: vi.fn(),
      uploadBrochure: vi.fn(),
      getBrochureSummaryJob: vi.fn(),
    });

    await userEvent.click(screen.getByRole("button", { name: "Delete draft" }));
    expect(
      await screen.findByText(
        "This workshop can no longer be deleted because it is not in DRAFT status.",
      ),
    ).toBeInTheDocument();
  });
});
