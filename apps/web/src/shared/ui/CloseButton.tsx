import { X } from "lucide-react";
import { useLocale } from "./useLocale";

export function CloseButton({ onClick }: { onClick: () => void }) {
  const { t } = useLocale();
  return (
    <button
      type="button"
      className="dialog-close absolute top-6 right-4 grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 leading-none text-ink hover:bg-canvas focus-visible:bg-canvas [&_svg]:block [&_svg]:size-5"
      aria-label={t("close")}
      onClick={onClick}
    >
      <X size={20} aria-hidden="true" />
    </button>
  );
}
