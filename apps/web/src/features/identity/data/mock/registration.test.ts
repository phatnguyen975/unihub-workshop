import { describe, expect, it } from "vitest";
import { createMockIdentity } from "./index";
import { AccessController } from "../../services/controller";

const createFreshMock = () => {
  const values = new Map<string, string>();
  return createMockIdentity({
    storage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        values.set(key, value);
      },
      removeItem: (key) => {
        values.delete(key);
      },
    },
    delay: async () => {},
    online: () => true,
  });
};

describe("mock student registration", () => {
  it("creates a normalized inactive student and rejects sign-in before activation", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      " Linh Nguyen ",
      " NEW@example.test ",
      "StrongPass1!",
      () => true,
    );
    await expect(
      service.login("new@example.test", "StrongPass1!", () => true),
    ).rejects.toMatchObject({ kind: "disabled" });
    await expect(
      service.registerStudent(
        "Other",
        "new@example.test",
        "StrongPass1!",
        () => true,
      ),
    ).rejects.toMatchObject({ kind: "duplicate" });
  });
  it("keeps existing version-one session data readable", async () => {
    const values = new Map<string, string>([
      [
        "unihub.access.mock.v1",
        JSON.stringify({
          version: 1,
          scenario: "normal",
          now: 1794618000,
          session: { id: "student", access: 1794618060, renew: 1794618600 },
          lock: false,
          activated: {},
        }),
      ],
    ]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
    };
    const service = createMockIdentity({
      storage,
      delay: async () => {},
      online: () => true,
    });
    expect(service.current()?.email).toBe("linh@example.test");
    expect(service.storageFailed()).toBe(false);
  });

  it("activates with a six-digit code including a leading zero exactly once", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      "Linh",
      "new@example.test",
      "StrongPass1!",
      () => true,
    );

    await expect(
      service.activateStudent("new@example.test", "84201", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });
    await expect(
      service.activateStudent("new@example.test", "084201", () => true),
    ).resolves.toBe(true);
    await expect(
      service.activateStudent("new@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "active" });
    await expect(
      service.login("new@example.test", "StrongPass1!", () => true),
    ).resolves.toMatchObject({ email: "new@example.test", role: "STUDENT" });
  });

  it("resend replaces the previous code, clears its single-use state, and accepts the newest code", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      "Student",
      "resend@example.test",
      "StrongPass1!",
      () => true,
    );
    await service.resendStudentActivation("resend@example.test", () => true);
    await expect(
      service.activateStudent("resend@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });
    await expect(
      service.activateStudent("resend@example.test", "527190", () => true),
    ).resolves.toBe(true);
  });

  it("does not issue a replacement after rate-limited or offline resend failures", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      "Student",
      "retry-resend@example.test",
      "StrongPass1!",
      () => true,
    );
    service.scenario("rate");
    await expect(
      service.resendStudentActivation("retry-resend@example.test", () => true),
    ).rejects.toMatchObject({ kind: "rate" });
    service.scenario("offline");
    await expect(
      service.resendStudentActivation("retry-resend@example.test", () => true),
    ).rejects.toMatchObject({ kind: "unavailable" });
    service.scenario("normal");
    await expect(
      service.activateStudent(
        "retry-resend@example.test",
        "084201",
        () => true,
      ),
    ).resolves.toBe(true);
  });

  it("reports missing accounts from resend without issuing a code", async () => {
    const service = createFreshMock();
    await expect(
      service.resendStudentActivation("missing@example.test", () => true),
    ).rejects.toMatchObject({ kind: "missingAccount" });
  });

  it("reports an account activated elsewhere before resend and issues no replacement code", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      "Student",
      "race@example.test",
      "StrongPass1!",
      () => true,
    );
    service.activateStudentInAnotherTab("race@example.test");
    await expect(
      service.resendStudentActivation("race@example.test", () => true),
    ).rejects.toMatchObject({ kind: "active" });
    await expect(
      service.activateStudent("race@example.test", "527190", () => true),
    ).rejects.toMatchObject({ kind: "active" });
    expect(service.current()).toBeNull();
  });

  it("keeps committed create, activation and resend outcomes recoverable when responses are lost", async () => {
    const service = createFreshMock();
    service.scenario("create-lost");
    await expect(
      service.registerStudent(
        "Student",
        "lost-create@example.test",
        "StrongPass1!",
        () => true,
      ),
    ).rejects.toMatchObject({ kind: "unknownRegistration" });
    service.scenario("verify-lost");
    await expect(
      service.activateStudent("lost-create@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "unknownActivation" });
    expect(service.current()).toBeNull();
    await expect(
      service.login("lost-create@example.test", "StrongPass1!", () => true),
    ).resolves.toMatchObject({ email: "lost-create@example.test" });
    service.clear();
    await service.registerStudent(
      "Student",
      "lost-resend@example.test",
      "StrongPass1!",
      () => true,
    );
    service.scenario("resend-lost");
    await expect(
      service.resendStudentActivation("lost-resend@example.test", () => true),
    ).rejects.toMatchObject({ kind: "unknownResend" });
    service.scenario("normal");
    await expect(
      service.activateStudent("lost-resend@example.test", "527190", () => true),
    ).resolves.toBe(true);
  });

  it("guards verify and resend with one in-flight mutation per email", async () => {
    let hold = false;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const values = new Map<string, string>();
    const service = createMockIdentity({
      storage: {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => {
          values.set(key, value);
        },
        removeItem: (key) => {
          values.delete(key);
        },
      },
      delay: async () => {
        if (hold) await gate;
      },
      online: () => true,
    });
    await service.registerStudent(
      "Student",
      "flight@example.test",
      "StrongPass1!",
      () => true,
    );
    hold = true;
    const resend = service.resendStudentActivation(
      "flight@example.test",
      () => true,
    );
    await expect(
      service.activateStudent("flight@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "inFlight" });
    release();
    await expect(resend).resolves.toBe(true);
  });

  it("discards an obsolete resend response after the attempt is cancelled", async () => {
    let hold = false;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const values = new Map<string, string>();
    const service = createMockIdentity({
      storage: {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => {
          values.set(key, value);
        },
        removeItem: (key) => {
          values.delete(key);
        },
      },
      delay: async () => {
        if (hold) await gate;
      },
      online: () => true,
    });
    await service.registerStudent(
      "Student",
      "stale@example.test",
      "StrongPass1!",
      () => true,
    );
    const controller = new AccessController(service, () => {});
    hold = true;
    const resend = controller.resendStudentActivation(
      "stale@example.test",
      () => true,
    );
    controller.cancel();
    release();
    await expect(resend).resolves.toBe(false);
    await expect(
      service.activateStudent("stale@example.test", "084201", () => true),
    ).resolves.toBe(true);
  });

  it("activates and signs in newly created student emails through the same contract", async () => {
    const service = createFreshMock();
    for (const email of [
      "directory-linked@example.test",
      "unlinked@example.test",
    ]) {
      await service.registerStudent(
        "Student",
        email,
        "StrongPass1!",
        () => true,
      );
      await expect(
        service.activateStudent(email, "084201", () => true),
      ).resolves.toBe(true);
      await expect(
        service.login(email, "StrongPass1!", () => true),
      ).resolves.toMatchObject({
        email,
        role: "STUDENT",
      });
    }
  });

  it("reports a missing account without changing fixture accounts or creating a session", async () => {
    const service = createFreshMock();
    await expect(
      service.activateStudent("missing@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "missingAccount" });
    expect(service.current()).toBeNull();
  });

  it("rejects expired and reset-purpose codes without activating the account", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      "Linh",
      "expired@example.test",
      "StrongPass1!",
      () => true,
    );
    service.advanceActivationWindow();
    await expect(
      service.activateStudent("expired@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });
    await service.registerStudent(
      "Linh",
      "other@example.test",
      "StrongPass1!",
      () => true,
    );
    await expect(
      service.activateStudent("other@example.test", "reset-084201", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });
    await expect(
      service.login("other@example.test", "StrongPass1!", () => true),
    ).rejects.toMatchObject({ kind: "disabled" });
  });

  it("accepts just before expiry and rejects exactly at the expiry boundary", async () => {
    const service = createFreshMock();
    await service.registerStudent(
      "Linh",
      "edge@example.test",
      "StrongPass1!",
      () => true,
    );
    service.advanceActivationWindow(15 * 60 - 1);
    await expect(
      service.activateStudent("edge@example.test", "084201", () => true),
    ).resolves.toBe(true);
    await service.registerStudent(
      "Linh",
      "boundary@example.test",
      "StrongPass1!",
      () => true,
    );
    service.advanceActivationWindow(15 * 60);
    await expect(
      service.activateStudent("boundary@example.test", "084201", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });
  });

  it("restores an activated student session without persisting passwords or codes", async () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
    };
    const first = createMockIdentity({
      storage,
      delay: async () => {},
      online: () => true,
    });
    await first.registerStudent(
      "Linh",
      "new@example.test",
      "StrongPass1!",
      () => true,
    );
    await first.activateStudent("new@example.test", "084201", () => true);
    await first.login("new@example.test", "StrongPass1!", () => true);

    const persisted = [...values.values()].join(" ");
    expect(persisted).not.toContain("StrongPass1!");
    expect(persisted).not.toContain("084201");

    const restored = createMockIdentity({
      storage,
      delay: async () => {},
      online: () => true,
    });
    await expect(restored.restore(() => true)).resolves.toMatchObject({
      email: "new@example.test",
      role: "STUDENT",
    });
    restored.reset();
    const resetService = createMockIdentity({
      storage,
      delay: async () => {},
      online: () => true,
    });
    expect(resetService.current()).toBeNull();
    await expect(
      resetService.login("new@example.test", "StrongPass1!", () => true),
    ).rejects.toMatchObject({ kind: "invalid" });
  });
});
