/**
 * Shared Tailwind class compositions for recurring product primitives.
 *
 * The leading semantic marker class (for example `btn` or `field`) is kept
 * where automated checks depend on it; all presentation comes from the
 * utility classes that follow.
 */

export const btn =
  "btn inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-[10px] border border-transparent bg-brand px-5 py-[11px] text-sm font-[650] text-on-brand no-underline hover:bg-brand-hover hover:no-underline";

export const btnWide = `${btn} w-full`;

export const btnSecondary = `${btn} secondary border-field-line bg-surface text-ink! hover:bg-tint`;

export const btnOutline =
  "btn-outline inline-flex cursor-pointer items-center justify-center rounded-lg border border-line bg-surface px-4 py-2 text-[0.9375rem] font-semibold text-ink";

export const btnDanger =
  "btn-danger inline-flex cursor-pointer items-center justify-center rounded-lg border border-danger bg-transparent px-4 py-2 text-[0.9375rem] font-semibold text-danger";

const noticeBase =
  "notice rounded-[9px] border border-line border-l-[3px] border-l-brand bg-tint px-4 py-3.5 text-sm break-anywhere [&_a]:mt-3 [&_a]:inline-block [&_button]:mt-3 [&_p+p]:mt-2";

export const notice = `${noticeBase} my-5`;

export const noticeFlat = noticeBase;

export const noticeError = `${noticeBase} error my-5 border-l-danger`;

export const noticeErrorFlat = `${noticeBase} error border-l-danger`;

export const noticeSuccess = `${noticeBase} success my-5 border-l-success`;

export const noticeSuccessFlat = `${noticeBase} success border-l-success`;

export const subtitle = "subtitle mt-3 mb-7 text-muted";

export const join =
  "join mt-6 border-t border-line pt-[22px] text-center text-sm text-muted [&_a]:ml-1 [&_a]:font-semibold";

export const backLink =
  "back-link mt-4 inline-flex min-h-11 items-center text-sm";

export const formBackLink =
  "back-link form-back-link mt-4 flex min-h-11 w-full items-center justify-center text-sm";

export const textAction =
  "text-action inline-flex min-h-11 items-center border-0 bg-transparent py-1 font-[650] text-brand underline underline-offset-[3px] hover:underline disabled:cursor-wait disabled:opacity-65";

export const formLinks = `${"form-links"} my-3.5 flex justify-end text-sm`;

export const dialog =
  "m-auto w-[min(480px,calc(100%-40px))] rounded-[20px] border border-line bg-surface p-8 text-ink [&::backdrop]:bg-[#0b122280] [&_h2]:pr-10 [&_p]:mt-4 [&_p]:text-muted";

export const dialogActions =
  "dialog-actions mt-7 flex flex-wrap justify-end gap-2.5";

export const field = "field mt-5";

export const fieldLabel = "mb-2 block text-sm font-semibold";

export const fieldInput =
  "min-h-12 w-full min-w-0 rounded-[9px] border border-field-line bg-surface px-[13px] py-[11px] text-ink [&[aria-invalid='true']]:border-danger";

export const fieldError = "mt-1.5 block text-[13px] text-danger";

export const fieldHint = "mt-1 text-[0.8125rem] text-muted";

export const statusBadge =
  "wallet-status inline-flex items-center rounded-full px-[0.65rem] py-[0.2rem] text-[0.8rem] font-bold";

const statusTones: Record<string, string> = {
  confirmed:
    "bg-[#dcfce7] text-[#166534] dark:bg-[#14532d] dark:text-[#bbf7d0]",
  pending: "bg-[#fef3c7] text-[#92400e] dark:bg-[#78350f] dark:text-[#fde68a]",
  canceled: "bg-[#fee2e2] text-[#991b1b] dark:bg-[#7f1d1d] dark:text-[#fecaca]",
  failed: "bg-[#fee2e2] text-[#991b1b] dark:bg-[#7f1d1d] dark:text-[#fecaca]",
  refunded: "bg-[#e0e7ff] text-[#3730a3] dark:bg-[#312e81] dark:text-[#c7d2fe]",
};

export const statusTone = (status: string): string =>
  `${statusBadge} wallet-status-${status.toLowerCase()} ${
    statusTones[status.toLowerCase()] ?? ""
  }`;

export const paymentStatusTone = (status: string): string =>
  statusTone(status === "COMPLETED" ? "CONFIRMED" : status);
