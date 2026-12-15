import type { Identity } from "../model/access";
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export type Fault =
  | "invalid"
  | "invalidDetails"
  | "disabled"
  | "unavailable"
  | "rate"
  | "notTemporary"
  | "unknownPassword"
  | "duplicate"
  | "invalidCode"
  | "active"
  | "missingAccount"
  | "inFlight"
  | "unknownRegistration"
  | "unknownActivation"
  | "unknownResend"
  | "unknownResetRequest"
  | "unknownReset";
export class AccessError extends Error {
  kind: Fault;
  retryAfterSeconds?: number;
  constructor(kind: Fault, retryAfterSeconds?: number) {
    super(kind);
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Normalizes an unknown thrown value to a user-facing fault kind. */
export function toFault(error: unknown): Fault {
  return error instanceof AccessError ? error.kind : "unavailable";
}
export interface IdentityService {
  current(): Identity | null;
  locked(): boolean;
  storageFailed(): boolean;
  login(
    email: string,
    password: string,
    current: () => boolean,
  ): Promise<Identity | null>;
  replace(
    email: string,
    password: string,
    next: string,
    current: () => boolean,
  ): Promise<Identity | null>;
  restore(current: () => boolean): Promise<Identity | null>;
  logout(current: () => boolean): Promise<void>;
  lock(): void;
  clear(): void;
}

export interface StudentRegistrationService {
  registerStudent(
    name: string,
    email: string,
    password: string,
    current: () => boolean,
  ): Promise<void>;
}
export interface StudentActivationService {
  activateStudent(
    email: string,
    code: string,
    current: () => boolean,
  ): Promise<boolean>;
  resendStudentActivation(
    email: string,
    current: () => boolean,
  ): Promise<boolean>;
}
export interface AccountRecoveryService {
  requestPasswordReset(email: string, current: () => boolean): Promise<void>;
  resetPassword(
    email: string,
    code: string,
    newPassword: string,
    current: () => boolean,
  ): Promise<void>;
  resendPasswordReset(email: string, current: () => boolean): Promise<void>;
}
export type AccessState =
  | {
      kind: "anonymous";
      message?: string;
    }
  | {
      kind: "restoring" | "renewing" | "logging-out";
    }
  | {
      kind: "authenticated";
      identity: Identity;
      message?: string;
    }
  | {
      kind: "temporary";
      email: string;
      credential: string;
    }
  | {
      kind: "restore-unavailable" | "logout-unconfirmed";
    };
