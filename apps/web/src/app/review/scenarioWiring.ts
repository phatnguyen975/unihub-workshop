import { createPaymentService } from "@/features/payments";
import { createWorkshopService } from "@/features/workshops";
import { createWalletService } from "@/features/registrations";
import { getRuntimeAppComposition } from "../services/runtimeApp";

/**
 * Service wiring for routes. Runtime uses the shared HTTP composition (one
 * authorized API/session store across identity, workshop, wallet and payment
 * services); deterministic mocks are selected only in `test` mode. DEV review
 * scenario listeners apply to the mock instances only.
 */
const testMode = import.meta.env.MODE === "test";

const mockWorkshopService = testMode ? createWorkshopService() : null;
const mockWalletService = testMode ? createWalletService() : null;
const mockPaymentService = testMode ? createPaymentService() : null;
const runtime = testMode ? null : getRuntimeAppComposition();

export const memberAdminService = runtime?.memberAdminService ?? null;
export const adminWorkshopService = runtime?.adminWorkshopService ?? null;
export const staffWorkshopService = runtime?.staffWorkshopService ?? null;
export const registrationRosterService =
  runtime?.registrationRosterService ?? null;
export const attendanceMonitoringService =
  runtime?.attendanceMonitoringService ?? null;
export const workshopService =
  runtime?.workshopService ?? requireMock(mockWorkshopService);
export const walletService =
  runtime?.walletService ?? requireMock(mockWalletService);
export const paymentService =
  runtime?.paymentService ?? requireMock(mockPaymentService);
export const notificationService = runtime?.notificationService ?? null;
export const ingestionReportService = runtime?.ingestionReportService ?? null;
export const notificationSse = runtime?.notificationSse ?? null;

function requireMock<T>(value: T | null): T {
  if (value === null) throw new Error("Test service composition missing");
  return value;
}

if (import.meta.env.DEV) {
  if (mockWorkshopService) {
    const scenario = sessionStorage.getItem("unihub.workshops.scenario");
    if (scenario) mockWorkshopService.scenario(scenario);
    window.addEventListener("unihub:workshop-scenario", (event) => {
      mockWorkshopService.scenario((event as CustomEvent<string>).detail);
      window.dispatchEvent(new Event("unihub:workshop-scenario-updated"));
    });
  }
  if (mockWalletService) {
    const walletScenario = sessionStorage.getItem("unihub.wallet.scenario");
    if (walletScenario) mockWalletService.scenario(walletScenario);
    const paidScenario = sessionStorage.getItem("unihub.paid.scenario");
    if (paidScenario) mockWalletService.scenario(paidScenario);
    window.addEventListener("unihub:wallet-scenario", (event) => {
      mockWalletService.scenario((event as CustomEvent<string>).detail);
      window.dispatchEvent(new Event("unihub:wallet-scenario-updated"));
    });
    window.addEventListener("unihub:paid-scenario", (event) => {
      const detail = (event as CustomEvent<string>).detail;
      sessionStorage.setItem("unihub.paid.scenario", detail);
      mockWalletService.scenario(detail);
      window.dispatchEvent(new Event("unihub:paid-scenario-updated"));
    });
  }
  if (mockPaymentService) {
    const paymentScenario = sessionStorage.getItem("unihub.payment.scenario");
    if (paymentScenario) mockPaymentService.scenario?.(paymentScenario);
    window.addEventListener("unihub:payment-scenario", (event) => {
      const detail = (event as CustomEvent<string>).detail;
      sessionStorage.setItem("unihub.payment.scenario", detail);
      mockPaymentService.scenario?.(detail);
      window.dispatchEvent(new Event("unihub:payment-scenario-updated"));
    });
  }
}
