import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useLocale } from "@/shared/ui/useLocale";
import type { RegistrationDetail } from "../model/wallet";
import type { WalletService } from "../services/contract";
import {
  FreeRegistrationDialog,
  type FreeRegistrationWorkshopInfo,
} from "./FreeRegistrationDialog";
import { btnWide } from "@/shared/ui/styles";

export interface FreeRegistrationActionProps {
  studentId: string;
  workshop: FreeRegistrationWorkshopInfo;
  service: WalletService;
  onSessionExpired: () => void;
}

export function FreeRegistrationAction({
  studentId,
  workshop,
  service,
  onSessionExpired,
}: FreeRegistrationActionProps) {
  const { t } = useLocale();
  const [activeRegistration, setActiveRegistration] =
    useState<RegistrationDetail | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [capacityExhausted, setCapacityExhausted] = useState(false);
  const lookupKey = `${studentId}:${workshop.workshopId}`;
  const [settledLookupKey, setSettledLookupKey] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void service
      .findActiveRegistrationForWorkshop(
        studentId,
        workshop.workshopId,
        controller.signal,
      )
      .then((found) => {
        if (!cancelled) {
          setActiveRegistration(found);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSettledLookupKey(lookupKey);
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [service, studentId, workshop.workshopId, lookupKey]);

  // Keep the action area reserved until the active lookup settles so
  // the register CTA never flashes before View ticket can appear.
  if (settledLookupKey !== lookupKey) {
    return (
      <div className={btnWide} aria-hidden="true">
        &nbsp;
      </div>
    );
  }

  if (activeRegistration && !dialogOpen) {
    const isPending = activeRegistration.status === "PENDING";
    return (
      <div className="space-y-3">
        <p className="inline-flex items-center rounded-full bg-(--tint) px-3 py-1 text-xs font-semibold text-(--brand)">
          {t(isPending ? "freeRegPendingBadge" : "freeRegRegisteredBadge")}
        </p>
        <Link className={btnWide} to={`/tickets/${activeRegistration.id}`}>
          {t("freeRegViewTicket")}
        </Link>
      </div>
    );
  }

  if (workshop.price > 0 && workshop.seats > 0) {
    return <p className="text-sm text-(--muted)">{t("freeRegPaidNotice")}</p>;
  }

  if (workshop.seats <= 0 || capacityExhausted) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        className={btnWide}
        onClick={() => setDialogOpen(true)}
      >
        {t("freeRegCta")}
      </button>
      <FreeRegistrationDialog
        open={dialogOpen}
        studentId={studentId}
        workshop={workshop}
        service={service}
        onClose={() => setDialogOpen(false)}
        onConfirmed={(registration) => {
          setActiveRegistration(registration);
        }}
        onCapacityFull={() => {
          setCapacityExhausted(true);
        }}
        onSessionExpired={onSessionExpired}
      />
    </>
  );
}
