import {
  hasEnded,
  type RegistrationDetail,
  type TicketCredential,
} from "./wallet";

export function ticketVisible(
  detail: Pick<RegistrationDetail, "status" | "endsAt" | "ticket">,
  now: number = Date.now(),
): boolean {
  return (
    detail.status === "CONFIRMED" &&
    !hasEnded(detail, now) &&
    detail.ticket !== null
  );
}

export function ticketFilename(registrationId: string): string {
  const safe = registrationId.replace(/[^a-zA-Z0-9-]/g, "");
  return `unihub-ticket-${safe || "ticket"}.png`;
}

export function ticketCode(ticket: TicketCredential): string {
  return `${ticket.payload}.${ticket.signature}`;
}

export function statusExplanationKeys(
  detail: Pick<RegistrationDetail, "status">,
  ended: boolean,
): { title: string; text: string } | null {
  if (detail.status === "PENDING") {
    return { title: "walletPendingTitle", text: "walletPendingText" };
  }
  if (detail.status === "CANCELED") {
    return { title: "walletCanceledTitle", text: "walletCanceledText" };
  }
  if (detail.status === "FAILED") {
    return { title: "walletFailedTitle", text: "walletFailedText" };
  }
  if (ended) {
    return { title: "walletEndedTitle", text: "walletEndedText" };
  }
  return null;
}
