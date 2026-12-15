import { createPaymentService } from "@/features/payments";
import { createWorkshopService } from "@/features/workshops";
import { createWalletService } from "@/features/registrations";

/**
 * DEV-only review scenario wiring. The singleton mock services are created
 * here so routes and the review toolbar share one instance; scenario
 * listeners never ship behavior into the production bundle beyond this
 * import-time DEV guard.
 */
export const workshopService = createWorkshopService();
export const walletService = createWalletService();
export const paymentService = createPaymentService();

if (import.meta.env.DEV) {
  const scenario = sessionStorage.getItem("unihub.workshops.scenario");
  if (scenario) workshopService.scenario(scenario);
  window.addEventListener("unihub:workshop-scenario", (event) => {
    workshopService.scenario((event as CustomEvent<string>).detail);
    window.dispatchEvent(new Event("unihub:workshop-scenario-updated"));
  });
  const walletScenario = sessionStorage.getItem("unihub.wallet.scenario");
  if (walletScenario) walletService.scenario(walletScenario);
  const paidScenario = sessionStorage.getItem("unihub.paid.scenario");
  if (paidScenario) walletService.scenario(paidScenario);
  window.addEventListener("unihub:wallet-scenario", (event) => {
    walletService.scenario((event as CustomEvent<string>).detail);
    window.dispatchEvent(new Event("unihub:wallet-scenario-updated"));
  });
  window.addEventListener("unihub:paid-scenario", (event) => {
    const detail = (event as CustomEvent<string>).detail;
    sessionStorage.setItem("unihub.paid.scenario", detail);
    walletService.scenario(detail);
    window.dispatchEvent(new Event("unihub:paid-scenario-updated"));
  });
  const paymentScenario = sessionStorage.getItem("unihub.payment.scenario");
  if (paymentScenario) paymentService.scenario?.(paymentScenario);
  window.addEventListener("unihub:payment-scenario", (event) => {
    const detail = (event as CustomEvent<string>).detail;
    sessionStorage.setItem("unihub.payment.scenario", detail);
    paymentService.scenario?.(detail);
    window.dispatchEvent(new Event("unihub:payment-scenario-updated"));
  });
}
