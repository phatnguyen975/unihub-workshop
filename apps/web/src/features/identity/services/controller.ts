import {
  AccessError,
  type AccessState,
  type AccountRecoveryService,
  type IdentityService,
  type StudentActivationService,
  type StudentRegistrationService,
} from "./contract";
import type { AccountSettingsService } from "./settingsService";
export class AccessController {
  private state: AccessState = { kind: "restoring" };
  private listeners = new Set<() => void>();
  private generation = 0;
  private restoration: Promise<void> | null = null;
  private service: IdentityService &
    StudentRegistrationService &
    StudentActivationService &
    AccountRecoveryService;
  private clearPrivate: () => void;
  readonly settings: AccountSettingsService | null;
  constructor(
    service: IdentityService &
      StudentRegistrationService &
      StudentActivationService &
      AccountRecoveryService,
    clearPrivate: () => void,
    settings: AccountSettingsService | null = null,
  ) {
    this.service = service;
    this.clearPrivate = clearPrivate;
    this.settings = settings;
  }
  async registerStudent(
    name: string,
    email: string,
    password: string,
    current: () => boolean,
  ) {
    const version = ++this.generation;
    const valid = () => version === this.generation && current();
    try {
      await this.service.registerStudent(name, email, password, valid);
      return valid();
    } catch (error) {
      if (valid()) throw error;
      return false;
    }
  }
  async activateStudent(
    email: string,
    code: string,
    currentAttempt: () => boolean,
  ) {
    const version = ++this.generation;
    const valid = () => version === this.generation && currentAttempt();
    try {
      const activated = await this.service.activateStudent(email, code, valid);
      return activated && valid();
    } catch (error) {
      if (valid()) throw error;
      return false;
    }
  }
  async resendStudentActivation(email: string, currentAttempt: () => boolean) {
    const version = ++this.generation;
    const valid = () => version === this.generation && currentAttempt();
    try {
      const sent = await this.service.resendStudentActivation(email, valid);
      return sent && valid();
    } catch (error) {
      if (valid()) throw error;
      return false;
    }
  }
  async requestPasswordReset(email: string, currentAttempt: () => boolean) {
    const version = ++this.generation;
    const valid = () => version === this.generation && currentAttempt();
    try {
      await this.service.requestPasswordReset(email, valid);
      return valid();
    } catch (error) {
      if (valid()) throw error;
      return false;
    }
  }
  async resetPassword(
    email: string,
    code: string,
    newPassword: string,
    currentAttempt: () => boolean,
  ) {
    const version = ++this.generation;
    const valid = () => version === this.generation && currentAttempt();
    try {
      await this.service.resetPassword(email, code, newPassword, valid);
      return valid();
    } catch (error) {
      if (valid()) throw error;
      return false;
    }
  }
  async resendPasswordReset(email: string, currentAttempt: () => boolean) {
    const version = ++this.generation;
    const valid = () => version === this.generation && currentAttempt();
    try {
      await this.service.resendPasswordReset(email, valid);
      return valid();
    } catch (error) {
      if (valid()) throw error;
      return false;
    }
  }
  getSnapshot = () => this.state;
  subscribe = (callback: () => void) => {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  };
  private set(state: AccessState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
  cancel() {
    this.generation++;
  }
  clearLocal = () => {
    this.cancel();
    this.service.clear();
    this.clearPrivate();
    this.set({ kind: "anonymous", message: "localRemoved" });
  };
  expireSession = () => {
    this.cancel();
    this.service.clear();
    this.clearPrivate();
    this.set({ kind: "anonymous", message: "expired" });
  };
  async login(email: string, password: string) {
    const version = ++this.generation;
    const current = () => version === this.generation;
    const identity = await this.service
      .login(email, password, current)
      .catch((error) => {
        if (current()) throw error;
        return null;
      });
    if (!identity || !current()) return;
    this.clearPrivate();
    this.set(
      identity.temporary
        ? { kind: "temporary", email, credential: password }
        : { kind: "authenticated", identity },
    );
  }
  async replace(email: string, password: string, next: string) {
    const version = ++this.generation;
    const current = () => version === this.generation;
    const identity = await this.service
      .replace(email, password, next, current)
      .catch((error) => {
        if (current()) throw error;
        return null;
      });
    if (identity && current()) {
      this.clearPrivate();
      this.set({ kind: "authenticated", identity, message: "passwordUpdated" });
    }
  }
  forgetTemporary() {
    if (this.state.kind === "temporary") {
      this.cancel();
      this.set({ kind: "anonymous" });
    }
  }
  restore = (): Promise<void> => {
    if (this.restoration) return this.restoration;
    if (this.service.locked()) {
      this.clearPrivate();
      this.set({ kind: "logout-unconfirmed" });
      return Promise.resolve();
    }
    const version = ++this.generation;
    const hadSession = this.service.current() !== null;
    this.clearPrivate();
    this.set({ kind: "restoring" });
    this.restoration = this.service
      .restore(() => version === this.generation)
      .then((identity) => {
        if (version === this.generation)
          this.set(
            identity
              ? { kind: "authenticated", identity }
              : {
                  kind: "anonymous",
                  message: hadSession ? "expired" : undefined,
                },
          );
      })
      .catch(() => {
        if (version === this.generation)
          this.set({ kind: "restore-unavailable" });
      })
      .finally(() => {
        this.restoration = null;
      });
    return this.restoration;
  };
  logout = async () => {
    const version = ++this.generation;
    this.service.lock();
    this.clearPrivate();
    this.set({ kind: "logging-out" });
    try {
      await this.service.logout(() => version === this.generation);
      if (version === this.generation)
        this.set({ kind: "anonymous", message: "signedOut" });
    } catch {
      if (version === this.generation) this.set({ kind: "logout-unconfirmed" });
    }
  };
  error(error: unknown) {
    return error instanceof AccessError ? error.kind : "unavailable";
  }
  consumeMessage(expected: string) {
    const state = this.state;
    if (
      (state.kind === "anonymous" || state.kind === "authenticated") &&
      state.message === expected
    )
      this.set({ ...state, message: undefined });
  }
  storageFailed = () => this.service.storageFailed();
}
