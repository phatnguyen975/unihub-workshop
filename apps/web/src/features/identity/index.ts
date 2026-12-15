export { AccessController } from "./services/controller";
export { IdentityProvider } from "./services/context";
export { useAccess } from "./services/useAccess";
export type {
  AccountRecoveryService,
  IdentityService,
  StudentActivationService,
  StudentRegistrationService,
} from "./services/contract";
export type { AccountSettingsService } from "./services/settingsService";
export { AccessForm } from "./ui/AccessForm";
export { AccountRecoveryForm } from "./ui/AccountRecoveryForm";
export { AccountSettingsPanel } from "./ui/AccountSettingsPanel";
export { StudentRegistrationForm } from "./ui/StudentRegistrationForm";
export { StudentActivationForm } from "./ui/StudentActivationForm";
export { safeDestination, landing, requiredRole } from "./model/access";
export type { Identity, Role } from "./model/access";
