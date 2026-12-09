import { z } from "zod";
import fixtures from "./fixtures.json";
import type { Identity, Role } from "../../model/access";
import {
  AccessError,
  type IdentityService,
  type StoragePort,
} from "../../services/contract";
const schema = z.object({
  version: z.literal(1),
  scenario: z.string(),
  now: z.number(),
  session: z
    .object({ id: z.string(), access: z.number(), renew: z.number() })
    .nullable(),
  lock: z.boolean(),
  activated: z.record(z.string(), z.string()),
  students: z
    .record(
      z.string(),
      z.object({
        identity: z.object({
          id: z.string(),
          email: z.string(),
          name: z.string(),
          role: z.literal("STUDENT"),
          organization: z.null(),
          temporary: z.boolean(),
        }),
        verifier: z.string(),
        active: z.boolean(),
      }),
    )
    .optional(),
});
const key = "unihub.access.mock.v1";
export interface MockOptions {
  storage?: StoragePort;
  delay?: (ms: number) => Promise<void>;
  online?: () => boolean;
}
export function createMockIdentity(options: MockOptions = {}) {
  const storage = options.storage ?? {
    getItem: (k: string) => sessionStorage.getItem(k),
    setItem: (k: string, v: string) => sessionStorage.setItem(k, v),
    removeItem: (k: string) => sessionStorage.removeItem(k),
  };
  const blank = () => ({
    version: 1 as const,
    scenario: "normal",
    now: fixtures.clockOrigin,
    session: null as {
      id: string;
      access: number;
      renew: number;
    } | null,
    lock: false,
    activated: {} as Record<string, string>,
    students: {} as Record<
      string,
      { identity: Identity; verifier: string; active: boolean }
    >,
  });
  let db = blank();
  let failed = false;
  try {
    const saved = schema.safeParse(JSON.parse(storage.getItem(key) ?? "null"));
    if (saved.success)
      db = { ...saved.data, students: saved.data.students ?? {} };
  } catch {
    failed = true;
  }
  const accounts = [...fixtures.accounts] as Identity[];
  const registrationAccounts = new Map<
    string,
    { identity: Identity; verifier: string; active: boolean }
  >();
  for (const student of Object.values(db.students)) {
    registrationAccounts.set(student.identity.email, student);
    if (student.active) accounts.push(student.identity);
  }
  const activationChallenges = new Map<
    string,
    { digest: string; expiresAt: number }
  >();
  const activationCodeSequence = new Map<string, number>();
  const inFlight = new Set<string>();
  if (db.session && !accounts.some((a) => a.id === db.session?.id))
    db.session = null;
  const save = () => {
    try {
      if (db.scenario === "storage") throw Error("Synthetic failure");
      storage.setItem(key, JSON.stringify(db));
      failed = false;
    } catch {
      failed = true;
      try {
        storage.removeItem(key);
      } catch {
        /* In-memory fallback. */
      }
    }
  };
  const issue = (a: Identity) => {
    db.session = {
      id: a.id,
      access: db.now + fixtures.accessSeconds,
      renew: db.now + fixtures.renewalSeconds,
    };
    db.lock = false;
    save();
  };
  const current = () => accounts.find((a) => a.id === db.session?.id) ?? null;
  const delay =
    options.delay ??
    ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const wait = async () => {
    const scenario = db.scenario;
    await delay(scenario === "slow" ? 2500 : fixtures.latencyMs);
    if (
      !(options.online?.() ?? navigator.onLine) ||
      ["offline", "unavailable"].includes(scenario)
    )
      throw new AccessError("unavailable");
    if (scenario === "rate") throw new AccessError("rate");
    return scenario;
  };
  const digest = async (value: string) =>
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
  const recoveryChallenges = new Map<
    string,
    { code: string; digest: string; expiresAt: number }
  >();
  let recoverySeq = 0;
  const createRecoveryChallenge = async () => {
    recoverySeq += 1;
    const code = String((recoverySeq * 271828 + 104729) % 1000000).padStart(
      6,
      "0",
    );
    return {
      code,
      digest: await digest(code),
      expiresAt: db.now + 15 * 60,
    };
  };
  const createActivationChallenge = async (email: string) => {
    const sequence = activationCodeSequence.get(email) ?? 0;
    const code = sequence % 2 === 0 ? "084201" : "527190";
    const codeDigest = await digest(code);
    return {
      sequence,
      challenge: { digest: codeDigest, expiresAt: db.now + 15 * 60 },
    };
  };
  const commitActivationChallenge = (
    email: string,
    next: Awaited<ReturnType<typeof createActivationChallenge>>,
  ) => {
    activationCodeSequence.set(email, next.sequence + 1);
    activationChallenges.set(email, next.challenge);
  };
  const check = async (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    const registered = registrationAccounts.get(normalized);
    if (registered && !registered.active) throw new AccessError("disabled");
    const a =
      registered?.identity ??
      accounts.find((a) => a.email.toLowerCase() === normalized);
    if (
      !a ||
      (registered
        ? (await digest(password)) !== registered.verifier
        : db.activated[a.id]
          ? (await digest(password)) !== db.activated[a.id]
          : password !== fixtures.demoPassword)
    )
      throw new AccessError("invalid");
    return a;
  };
  const service: IdentityService = {
    current,
    locked: () => db.lock,
    storageFailed: () => failed,
    async login(email, password, valid) {
      const mode = await wait();
      if (!valid()) return null;
      const a = await check(email, password);
      if (!valid()) return null;
      if (mode === "invalid") throw new AccessError("invalid");
      if (mode === "disabled") throw new AccessError("disabled");
      const identity = {
        ...a,
        role: a.role as Role,
        temporary: a.temporary && !db.activated[a.id],
      };
      if (!identity.temporary) issue(identity);
      return identity;
    },
    async replace(email, password, next, valid) {
      const mode = await wait();
      if (!valid()) return null;
      const a = await check(email, password);
      if (!a.temporary || db.activated[a.id])
        throw new AccessError("notTemporary");
      const verifier = await digest(next);
      if (!valid()) return null;
      db.activated[a.id] = verifier;
      save();
      if (mode === "lost-password") throw new AccessError("unknownPassword");
      issue(a);
      return { ...a, temporary: false };
    },
    async restore(valid) {
      if (!db.session) return null;
      await wait();
      if (!valid()) return null;
      if (db.session.renew <= db.now) {
        this.clear();
        return null;
      }
      if (db.session.access <= db.now) {
        db.session.access = db.now + fixtures.accessSeconds;
        save();
      }
      const a = current();
      return a ? { ...a, temporary: false } : null;
    },
    async logout(valid) {
      const mode = await wait();
      if (!valid()) return;
      if (mode === "logout-failure") throw new AccessError("unavailable");
      if (mode === "logout-lost" && db.session) {
        db.session = null;
        save();
        throw new AccessError("unavailable");
      }
      this.clear();
    },
    lock() {
      db.lock = true;
      save();
    },
    clear() {
      db.session = null;
      db.lock = false;
      save();
    },
  };
  return Object.assign(service, {
    async registerStudent(
      name: string,
      email: string,
      password: string,
      valid: () => boolean,
    ) {
      const normalized = email.trim().toLowerCase();
      if (inFlight.has(normalized)) throw new AccessError("inFlight");
      inFlight.add(normalized);
      try {
        const mode = await wait();
        if (!valid()) return;
        if (
          registrationAccounts.has(normalized) ||
          accounts.some((account) => account.email.toLowerCase() === normalized)
        )
          throw new AccessError("duplicate");
        const identity: Identity = {
          id: `student-${normalized}`,
          email: normalized,
          name: name.trim(),
          role: "STUDENT",
          organization: null,
          temporary: false,
        };
        const verifier = await digest(password);
        if (!valid()) return;
        const account = { identity, verifier, active: false };
        const nextChallenge = await createActivationChallenge(normalized);
        if (!valid()) return;
        registrationAccounts.set(normalized, account);
        db.students[normalized] = account;
        commitActivationChallenge(normalized, nextChallenge);
        save();
        if (mode === "create-lost")
          throw new AccessError("unknownRegistration");
      } finally {
        inFlight.delete(normalized);
      }
    },
    async activateStudent(email: string, code: string, valid: () => boolean) {
      const normalized = email.trim().toLowerCase();
      if (inFlight.has(normalized)) throw new AccessError("inFlight");
      inFlight.add(normalized);
      try {
        const mode = await wait();
        if (!valid()) return false;
        const account = registrationAccounts.get(normalized);
        if (!account) throw new AccessError("missingAccount");
        if (account.active) throw new AccessError("active");
        const challenge = activationChallenges.get(normalized);
        if (
          !challenge ||
          challenge.expiresAt <= db.now ||
          (await digest(code.trim())) !== challenge.digest
        )
          throw new AccessError("invalidCode");
        if (!valid()) return false;
        account.active = true;
        db.students[normalized] = account;
        activationChallenges.delete(normalized);
        if (!accounts.some((existing) => existing.id === account.identity.id))
          accounts.push(account.identity);
        save();
        if (mode === "verify-lost") throw new AccessError("unknownActivation");
        return true;
      } finally {
        inFlight.delete(normalized);
      }
    },
    async resendStudentActivation(email: string, valid: () => boolean) {
      const normalized = email.trim().toLowerCase();
      if (inFlight.has(normalized)) throw new AccessError("inFlight");
      inFlight.add(normalized);
      try {
        const mode = await wait();
        if (!valid()) return false;
        const account = registrationAccounts.get(normalized);
        if (!account) throw new AccessError("missingAccount");
        if (account.active) throw new AccessError("active");
        const nextChallenge = await createActivationChallenge(normalized);
        if (!valid()) return false;
        if (account.active) throw new AccessError("active");
        commitActivationChallenge(normalized, nextChallenge);
        save();
        if (mode === "resend-lost") throw new AccessError("unknownResend");
        return true;
      } finally {
        inFlight.delete(normalized);
      }
    },
    async requestPasswordReset(email: string, valid: () => boolean) {
      const normalized = email.trim().toLowerCase();
      if (inFlight.has(normalized)) throw new AccessError("inFlight");
      inFlight.add(normalized);
      try {
        const mode = await wait();
        if (!valid()) return;
        const account = accounts.find(
          (entry) => entry.email.toLowerCase() === normalized,
        );
        if (account) {
          const challenge = await createRecoveryChallenge();
          if (!valid()) return;
          recoveryChallenges.set(normalized, challenge);
        }
        if (mode === "register-lost")
          throw new AccessError("unknownResetRequest");
      } finally {
        inFlight.delete(normalized);
      }
    },
    async resendPasswordReset(email: string, valid: () => boolean) {
      const normalized = email.trim().toLowerCase();
      if (inFlight.has(normalized)) throw new AccessError("inFlight");
      inFlight.add(normalized);
      try {
        const mode = await wait();
        if (!valid()) return;
        const account = accounts.find(
          (entry) => entry.email.toLowerCase() === normalized,
        );
        if (account) {
          const challenge = await createRecoveryChallenge();
          if (!valid()) return;
          recoveryChallenges.set(normalized, challenge);
        }
        if (mode === "resend-lost") throw new AccessError("unknownResend");
      } finally {
        inFlight.delete(normalized);
      }
    },
    async resetPassword(
      email: string,
      code: string,
      newPassword: string,
      valid: () => boolean,
    ) {
      const normalized = email.trim().toLowerCase();
      if (inFlight.has(normalized)) throw new AccessError("inFlight");
      inFlight.add(normalized);
      try {
        const mode = await wait();
        if (!valid()) return;
        const account = accounts.find(
          (entry) => entry.email.toLowerCase() === normalized,
        );
        const challenge = recoveryChallenges.get(normalized);
        if (
          !account ||
          !challenge ||
          challenge.expiresAt <= db.now ||
          (await digest(code.trim())) !== challenge.digest
        ) {
          throw new AccessError("invalidCode");
        }
        if (!valid()) return;
        const newVerifier = await digest(newPassword);
        db.activated[account.id] = newVerifier;
        const reg = registrationAccounts.get(normalized);
        if (reg) {
          reg.verifier = newVerifier;
          db.students[normalized] = reg;
        }
        recoveryChallenges.delete(normalized);
        if (db.session?.id === account.id) db.session = null;
        save();
        if (mode === "verify-lost") throw new AccessError("unknownReset");
      } finally {
        inFlight.delete(normalized);
      }
    },
    latestRecoveryCode(email: string) {
      return recoveryChallenges.get(email.trim().toLowerCase())?.code ?? null;
    },
    activateStudentInAnotherTab(email: string) {
      const normalized = email.trim().toLowerCase();
      const account = registrationAccounts.get(normalized);
      if (!account || account.active) return false;
      account.active = true;
      db.students[normalized] = account;
      activationChallenges.delete(normalized);
      if (!accounts.some((existing) => existing.id === account.identity.id))
        accounts.push(account.identity);
      save();
      return true;
    },
    resetRegistration() {
      registrationAccounts.clear();
      activationChallenges.clear();
      activationCodeSequence.clear();
      db.students = {};
      for (let index = accounts.length - 1; index >= 0; index--)
        if (accounts[index].id.startsWith("student-"))
          accounts.splice(index, 1);
      save();
    },
    scenario(value: string) {
      db.scenario = value;
      save();
    },
    advance() {
      db.now += 61;
      save();
    },
    advanceActivationWindow(seconds = 16 * 60) {
      db.now += seconds;
      save();
    },
    revoke() {
      if (db.session) {
        db.session.renew = db.now - 1;
        db.session.access = db.now - 1;
        save();
      }
    },
    reset() {
      db = blank();
      registrationAccounts.clear();
      activationChallenges.clear();
      activationCodeSequence.clear();
      inFlight.clear();
      accounts.splice(0, accounts.length, ...(fixtures.accounts as Identity[]));
      save();
    },
    accounts: fixtures.accounts,
    scenarios: fixtures.scenarios,
  });
}
export type MockIdentityService = ReturnType<typeof createMockIdentity>;
export { MockAccountSettingsService } from "../../services/settingsService";
