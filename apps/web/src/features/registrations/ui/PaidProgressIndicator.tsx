import { useLocale } from "@/shared/ui/useLocale";

export type PaidStep = "reserve" | "pay" | "ticket";

const STEPS: PairedStep[] = [
  { id: "reserve", key: "paidProgressReserve" },
  { id: "pay", key: "paidProgressPay" },
  { id: "ticket", key: "paidProgressTicket" },
];

interface PairedStep {
  id: PaidStep;
  key: string;
}

export function PaidProgressIndicator({ current }: { current: PaidStep }) {
  const { t } = useLocale();
  const currentIndex = STEPS.findIndex((step) => step.id === current);

  return (
    <ol
      aria-label={t("paidProgressLabel")}
      className="flex items-center gap-2 text-xs font-semibold"
    >
      {STEPS.map((step, index) => {
        const state =
          index < currentIndex
            ? "complete"
            : index === currentIndex
              ? "current"
              : "upcoming";
        return (
          <li
            key={step.id}
            aria-current={state === "current" ? "step" : undefined}
            className="flex min-w-0 flex-1 items-center gap-2 last:flex-none"
          >
            <span
              aria-hidden="true"
              className={
                state === "upcoming"
                  ? "size-3 shrink-0 rounded-full border border-(--line) bg-(--surface)"
                  : state === "current"
                    ? "size-3 shrink-0 rounded-full bg-(--brand) ring-4 ring-(--tint)"
                    : "size-3 shrink-0 rounded-full bg-(--brand)"
              }
            />
            <span
              className={
                state === "current"
                  ? "shrink-0 text-(--brand)"
                  : state === "complete"
                    ? "shrink-0 text-(--ink)"
                    : "shrink-0 text-(--muted)"
              }
            >
              {t(step.key)}
            </span>
            {index < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={
                  index < currentIndex
                    ? "h-px min-w-3 flex-1 bg-(--brand)"
                    : "h-px min-w-3 flex-1 bg-(--line)"
                }
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
