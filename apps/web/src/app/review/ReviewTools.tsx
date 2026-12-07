import type { MockIdentityService } from "@/features/identity/data/mock/index";
import type { AccessController } from "@/features/identity";
import { useState } from "react";

const workshopScenarios = [
  "normal",
  "empty",
  "no-featured",
  "slow",
  "list-error",
  "offline",
  "detail-error",
];
const walletScenarios = [
  "happy",
  "empty",
  "empty-upcoming",
  "empty-past",
  "slow",
  "error",
  "offline",
  "continuation-error",
  "download-fail",
  "session-expired",
];
const paidScenarios = [
  "paid-happy",
  "paid-slow",
  "payment-failed",
  "payment-pending",
  "payment-pending-then-confirmed",
  "payment-timeout",
  "capacity-full",
  "already-registered",
  "schedule-overlap",
  "in-flight",
  "rate-limited",
  "unavailable",
  "offline",
  "session-expired",
  "existing-pending",
  "existing-confirmed",
];
const paymentScenarios = [
  "happy",
  "empty",
  "empty-filtered",
  "slow",
  "error",
  "rate-limited",
  "offline",
  "continuation-fail",
  "session-expired",
  "missing",
];
export default function ReviewTools({
  service,
  controller,
}: {
  service: MockIdentityService;
  controller: AccessController;
}) {
  const [workshopScenario, setWorkshopScenario] = useState("normal");
  const [walletScenario, setWalletScenario] = useState("happy");
  const [paidScenario, setPaidScenario] = useState("paid-happy");
  const [paymentScenario, setPaymentScenario] = useState("happy");
  const [activationEmail, setActivationEmail] = useState("");
  const setWorkshopScenarioAndNotify = (value: string) => {
    setWorkshopScenario(value);
    window.dispatchEvent(
      new CustomEvent("unihub:workshop-scenario", { detail: value }),
    );
  };
  const setWalletScenarioAndNotify = (value: string) => {
    setWalletScenario(value);
    window.dispatchEvent(
      new CustomEvent("unihub:wallet-scenario", { detail: value }),
    );
  };
  const setPaidScenarioAndNotify = (value: string) => {
    setPaidScenario(value);
    window.dispatchEvent(
      new CustomEvent("unihub:paid-scenario", { detail: value }),
    );
  };
  const setPaymentScenarioAndNotify = (value: string) => {
    setPaymentScenario(value);
    window.dispatchEvent(
      new CustomEvent("unihub:payment-scenario", { detail: value }),
    );
  };

  return (
    <aside className="reviewbar" aria-label="MOCK review scenarios">
      <div className="review-top">
        <strong>MOCK review</strong>
      </div>
      <div className="review-controls">
        <label>
          Service scenario{" "}
          <select
            aria-label="Service scenario"
            onChange={(e) => service.scenario(e.target.value)}
          >
            {service.scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Workshop scenario{" "}
          <select
            aria-label="Workshop scenario"
            value={workshopScenario}
            onChange={(event) =>
              setWorkshopScenarioAndNotify(event.target.value)
            }
          >
            {workshopScenarios.map((scenario) => (
              <option value={scenario} key={scenario}>
                {scenario}
              </option>
            ))}
          </select>
        </label>
        <label>
          Wallet scenario{" "}
          <select
            aria-label="Wallet scenario"
            value={walletScenario}
            onChange={(event) => setWalletScenarioAndNotify(event.target.value)}
          >
            {walletScenarios.map((scenario) => (
              <option value={scenario} key={scenario}>
                {scenario}
              </option>
            ))}
          </select>
        </label>
        <label>
          Payment scenario{" "}
          <select
            aria-label="Payment scenario"
            value={paymentScenario}
            onChange={(event) =>
              setPaymentScenarioAndNotify(event.target.value)
            }
          >
            {paymentScenarios.map((scenario) => (
              <option value={scenario} key={scenario}>
                {scenario}
              </option>
            ))}
          </select>
        </label>
        <label>
          Paid registration scenario{" "}
          <select
            aria-label="Paid registration scenario"
            value={paidScenario}
            onChange={(event) => setPaidScenarioAndNotify(event.target.value)}
          >
            {paidScenarios.map((scenario) => (
              <option value={scenario} key={scenario}>
                {scenario}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => setPaidScenarioAndNotify("paid-happy")}>
          Reset paid scenario
        </button>
        <button onClick={() => setWorkshopScenarioAndNotify("normal")}>
          Reset workshop scenario
        </button>
        <button
          onClick={() => {
            service.advance();
            void controller.restore();
          }}
        >
          Advance clock +61s
        </button>
        <label>
          Activation test email{" "}
          <input
            aria-label="Activation test email"
            type="email"
            value={activationEmail}
            onChange={(event) => setActivationEmail(event.target.value)}
          />
        </label>
        <button onClick={() => service.advanceActivationWindow()}>
          Advance activation clock +16m
        </button>
        <button
          disabled={!activationEmail.trim()}
          onClick={() => service.activateStudentInAnotherTab(activationEmail)}
        >
          Activate in another tab
        </button>
        <button
          onClick={() => {
            service.revoke();
            void controller.restore();
          }}
        >
          Revoke session
        </button>
        <button
          onClick={() => {
            service.reset();
            location.assign("/login");
          }}
        >
          Reset
        </button>
      </div>
      <p>
        Public synthetic examples: linh@example.test / minh@example.test /
        an@example.test / new.staff@example.test / new.organizer@example.test —
        UniHubDemo1!
      </p>
    </aside>
  );
}
