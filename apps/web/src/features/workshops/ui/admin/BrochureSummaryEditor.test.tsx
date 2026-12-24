import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { BrochureSummaryEditor } from "./BrochureSummaryEditor";

function renderEditor(props: {
  markdown: string;
  readOnly?: boolean;
  onChange?: (markdown: string) => void;
}) {
  return render(
    <LocaleProvider>
      <BrochureSummaryEditor {...props} />
    </LocaleProvider>,
  );
}

describe("BrochureSummaryEditor", () => {
  it("renders markdown content with formatting toolbar in editable mode", () => {
    renderEditor({
      markdown: "## Objectives\n\n- **Learn** React\n- Build UI",
    });

    expect(screen.getByRole("toolbar")).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "AI Brochure Summary" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Heading" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bold" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Italic" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Bullet list" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Objectives")).toBeInTheDocument();
    expect(screen.getByText("Learn")).toBeInTheDocument();
  });

  it("hides toolbar in read-only mode", () => {
    renderEditor({
      markdown: "## Read-only Summary\n\nWorkshop overview.",
      readOnly: true,
    });

    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "AI Brochure Summary" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Read-only Summary")).toBeInTheDocument();
    expect(screen.getByText("Workshop overview.")).toBeInTheDocument();
  });
});
