import { createPaymentService } from "@/features/payments";
import { createWorkshopService } from "@/features/workshops";
import { createHttpWorkshops } from "@/features/workshops/data/http/index";
import { createWalletService } from "@/features/registrations";
import { readRuntimeConfig } from "../config/runtime";

/**
 * Singleton service wiring for routes. Workshop discovery uses the real
 * HTTP catalog in runtime and the deterministic mock only in test mode;
 * wallet/payment remain mock until their own integration. DEV scenario
 * listeners apply to the mock instances only.
 */
const mockWorkshopService =
  import.meta.env.MODE === "test" ? createWorkshopService() : null;
export const workshopService =
  mockWorkshopService ?? createHttpWorkshops(readRuntimeConfig().apiBaseUrl);
export const walletService = createWalletService();
export const paymentService = createPaymentService();

if (import.meta.env.DEV) {
  if (mockWorkshopService) {
    const scenario = sessionStorage.getItem("unihub.workshops.scenario");
    if (scenario) mockWorkshopService.scenario(scenario);
    window.addEventListener("unihub:workshop-scenario", (event) => {
      mockWorkshopService.scenario((event as CustomEvent<string>).detail);
      window.dispatchEvent(new Event("unihub:workshop-scenario-updated"));
    });
  }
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
