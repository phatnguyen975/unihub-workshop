import {
  AccessError,
  type AccessState,
  type AccountRecoveryService,
  type IdentityService,
  type StudentActivationService,
  type StudentRegistrationService,
} from "./contract";
import type { Identity } from "../model/access";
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
      .then(async (identity) => {
        if (version !== this.generation) return;
        if (!identity) {
          this.set({
            kind: "anonymous",
            message: hadSession ? "expired" : undefined,
          });
          return;
        }
        const profile = await this.loadProfile(identity);
        if (version !== this.generation) return;
        this.set({
          kind: "authenticated",
          identity: profile
            ? {
                ...identity,
                name: profile.fullName,
                avatarUrl: profile.avatarUrl,
              }
            : identity,
        });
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
  updateIdentityName = (name: string) => {
    if (this.state.kind !== "authenticated") return;
    this.set({
      kind: "authenticated",
      identity: { ...this.state.identity, name },
      message: this.state.message,
    });
  };
  updateIdentityAvatar = (avatarUrl: string | null) => {
    if (this.state.kind !== "authenticated") return;
    this.set({
      kind: "authenticated",
      identity: { ...this.state.identity, avatarUrl },
      message: this.state.message,
    });
  };
  private async loadProfile(identity: Identity) {
    if (!this.settings) return null;
    try {
      return await this.settings.getProfile(identity);
    } catch {
      return null;
    }
  }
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
