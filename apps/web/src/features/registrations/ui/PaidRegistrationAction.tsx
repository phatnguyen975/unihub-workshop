import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useLocale } from "@/shared/ui/useLocale";
import type { RegistrationDetail } from "../model/wallet";
import type { WalletService } from "../services/contract";
import {
  PaidRegistrationDialog,
  type PaidRegistrationWorkshopInfo,
} from "./PaidRegistrationDialog";

export interface PaidRegistrationActionProps {
  studentId: string;
  workshop: PaidRegistrationWorkshopInfo;
  service: WalletService;
  onSessionExpired: () => void;
  onSeatsChanged?: (advisorySeatsRemaining: number) => void;
}

export function PaidRegistrationAction({
  studentId,
  workshop,
  service,
  onSessionExpired,
  onSeatsChanged,
}: PaidRegistrationActionProps) {
  const { t } = useLocale();
  const [activeRegistration, setActiveRegistration] =
    useState<RegistrationDetail | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resumeRegistration, setResumeRegistration] =
    useState<RegistrationDetail | null>(null);
  const [seatOverride, setSeatOverride] = useState<{
    slug: string;
    seats: number;
  } | null>(null);
  const advisorySeats =
    seatOverride !== null && seatOverride.slug === workshop.slug
      ? seatOverride.seats
      : workshop.seats;

  useEffect(() => {
    let cancelled = false;
    void service
      .findActiveRegistrationForWorkshop(studentId, workshop.slug)
      .then((found) => {
        if (!cancelled) {
          setActiveRegistration(found);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [service, studentId, workshop.slug]);

  if (workshop.price <= 0) {
    return null;
  }

  const openFreshDialog = () => {
    setResumeRegistration(null);
    setDialogOpen(true);
  };

  const openResumeDialog = (registration: RegistrationDetail) => {
    setResumeRegistration(registration);
    setDialogOpen(true);
  };

  const handleSeatsUpdate = (remaining: number) => {
    setSeatOverride({ slug: workshop.slug, seats: remaining });
    onSeatsChanged?.(remaining);
  };

  if (activeRegistration && !dialogOpen) {
    if (activeRegistration.status === "CONFIRMED") {
      return (
        <div className="space-y-3">
          <p className="inline-flex items-center rounded-full bg-(--tint) px-3 py-1 text-xs font-semibold text-(--brand)">
            {t("paidConfirmedBadge")}
          </p>
          <Link className="btn w-full" to={`/tickets/${activeRegistration.id}`}>
            {t("paidViewTicket")}
          </Link>
        </div>
      );
    }

    if (activeRegistration.status === "PENDING") {
      return (
        <>
          <div className="space-y-3">
            <p className="inline-flex items-center rounded-full bg-(--tint) px-3 py-1 text-xs font-semibold text-(--brand)">
              {t("paidPendingBadge")}
            </p>
            <button
              type="button"
              className="btn w-full"
              onClick={() => openResumeDialog(activeRegistration)}
            >
              {t("paidContinuePayment")}
            </button>
          </div>
          {dialogOpen ? (
            <PaidRegistrationDialog
              key={resumeRegistration?.id ?? "fresh"}
              open={dialogOpen}
              studentId={studentId}
              workshop={{ ...workshop, seats: advisorySeats }}
              service={service}
              resumeRegistration={resumeRegistration}
              onClose={() => {
                setDialogOpen(false);
                setResumeRegistration(null);
              }}
              onConfirmed={(registration, remaining) => {
                setActiveRegistration(registration);
                handleSeatsUpdate(remaining);
              }}
              onSeatsChanged={handleSeatsUpdate}
              onSessionExpired={onSessionExpired}
            />
          ) : null}
        </>
      );
    }

    if (activeRegistration.status === "FAILED") {
      return (
        <>
          <div className="space-y-3">
            <p className="inline-flex items-center rounded-full bg-(--danger-bg,var(--tint)) px-3 py-1 text-xs font-semibold text-(--danger)">
              {t("paidFailedBadge")}
            </p>
            {advisorySeats > 0 ? (
              <button
                type="button"
                className="btn w-full"
                onClick={openFreshDialog}
              >
                {t("paidCta")}
              </button>
            ) : null}
          </div>
          {dialogOpen ? (
            <PaidRegistrationDialog
              key={resumeRegistration?.id ?? "fresh"}
              open={dialogOpen}
              studentId={studentId}
              workshop={{ ...workshop, seats: advisorySeats }}
              service={service}
              resumeRegistration={resumeRegistration}
              onClose={() => {
                setDialogOpen(false);
                setResumeRegistration(null);
              }}
              onConfirmed={(registration, remaining) => {
                setActiveRegistration(registration);
                handleSeatsUpdate(remaining);
              }}
              onSeatsChanged={handleSeatsUpdate}
              onSessionExpired={onSessionExpired}
            />
          ) : null}
        </>
      );
    }
  }

  if (advisorySeats <= 0 && !dialogOpen) {
    return null;
  }

  return (
    <>
      <button type="button" className="btn w-full" onClick={openFreshDialog}>
        {t("paidCta")}
      </button>
      <PaidRegistrationDialog
        open={dialogOpen}
        studentId={studentId}
        workshop={{ ...workshop, seats: advisorySeats }}
        service={service}
        resumeRegistration={resumeRegistration}
        onClose={() => {
          setDialogOpen(false);
          setResumeRegistration(null);
        }}
        onConfirmed={(registration, remaining) => {
          setActiveRegistration(registration);
          handleSeatsUpdate(remaining);
        }}
        onSeatsChanged={handleSeatsUpdate}
        onSessionExpired={onSessionExpired}
      />
    </>
  );
}
