#!/usr/bin/env node
/**
 * UniHub Workshop — k6 Performance Test Data Setup Script
 *
 * Provisions/reuses test accounts (organizer, staff, students), creates &
 * publishes fresh performance-test workshops, assigns staff, pre-registers
 * tickets for attendance sync, and writes:
 *   perf/k6/.generated/perf-context.json  (gitignored)
 *
 * Required env vars:
 *   PERF_ORGANIZER_EMAIL      Seeded or existing ORGANIZER email
 *   PERF_ORGANIZER_PASSWORD   Organizer password
 *
 * Optional env vars:
 *   BASE_URL                  Default: http://localhost
 *   MAILPIT_URL               Default: http://localhost:8025
 *   PERF_PASSWORD             Default: PerfTest@123
 *   PERF_STAFF_EMAIL          Default: perf.staff@unihub.edu.vn
 *   PERF_STUDENT_CSV          Default: docs/data/students-csv/students-2026-08-31T010000Z.csv
 *   PERF_STUDENT_LIMIT        Default: 40
 *   PERF_SPIKE_CAPACITY       Default: 20
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");
const OUT_DIR = path.resolve(__dirname, "../.generated");
const OUT_FILE = path.join(OUT_DIR, "perf-context.json");

const BASE_URL = (process.env.BASE_URL || "http://localhost").replace(
  /\/+$/,
  "",
);
const MAILPIT_URL = (process.env.MAILPIT_URL || "http://localhost:8025").replace(
  /\/+$/,
  "",
);
const ORGANIZER_EMAIL = process.env.PERF_ORGANIZER_EMAIL || "";
const ORGANIZER_PASSWORD = process.env.PERF_ORGANIZER_PASSWORD || "";
const PERF_PASSWORD = process.env.PERF_PASSWORD || "PerfTest@123";
const STAFF_EMAIL = process.env.PERF_STAFF_EMAIL || "perf.staff@unihub.edu.vn";
const STUDENT_CSV = path.resolve(
  REPO_ROOT,
  process.env.PERF_STUDENT_CSV ||
    "docs/data/students-csv/students-2026-08-31T010000Z.csv",
);
const STUDENT_LIMIT = parseInt(process.env.PERF_STUDENT_LIMIT || "40", 10);
const SPIKE_CAPACITY = parseInt(process.env.PERF_SPIKE_CAPACITY || "20", 10);

let ipCounter = 1;
function nextIp() {
  const n = ipCounter++;
  return `10.210.${Math.floor(n / 250) % 255}.${(n % 250) + 1}`;
}

async function api(method, urlPath, { token, body, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Forwarded-For": nextIp(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (_) {}
  return { status: res.status, json, text };
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function findMailpitMessage(recipientEmail, predicate, retries = 12) {
  const target = recipientEmail.toLowerCase();
  for (let i = 0; i < retries; i++) {
    const res = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${target}`)}`,
    );
    if (res.ok) {
      const data = await res.json();
      const messages = data.messages || [];
      for (const msg of messages) {
        const detailRes = await fetch(
          `${MAILPIT_URL}/api/v1/message/${msg.ID}`,
        );
        if (!detailRes.ok) continue;
        const detail = await detailRes.json();
        const content = `${detail.Subject || ""}\n${detail.Text || ""}\n${detail.HTML || ""}`;
        const match = predicate(content);
        if (match) return match;
      }
    }
    await sleep(500);
  }
  return null;
}

async function login(email, password) {
  const res = await api("POST", "/api/v1/auth/login", {
    body: { email, password },
  });
  if (res.status === 200 && res.json?.data?.accessToken) {
    return {
      ok: true,
      token: res.json.data.accessToken,
      user: res.json.data.user,
    };
  }
  // Handle first-login temporary password automatically
  if (
    res.status === 403 &&
    res.text.includes("temporary-password")
  ) {
    const swap = await api("POST", "/api/v1/auth/password/temporary", {
      body: {
        email,
        currentPassword: password,
        newPassword: PERF_PASSWORD,
      },
    });
    if (swap.status === 200 && swap.json?.data?.accessToken) {
      return {
        ok: true,
        token: swap.json.data.accessToken,
        user: swap.json.data.user,
      };
    }
  }
  return { ok: false, status: res.status, body: res.text };
}

async function ensureStaff(organizerToken) {
  let staffLogin = await login(STAFF_EMAIL, PERF_PASSWORD);
  if (staffLogin.ok) {
    console.log(`[staff] Reusing existing staff: ${STAFF_EMAIL}`);
    return staffLogin;
  }

  console.log(`[staff] Provisioning ${STAFF_EMAIL}...`);
  const createRes = await api("POST", "/api/v1/admin/organizations/users", {
    token: organizerToken,
    body: {
      email: STAFF_EMAIL,
      fullName: "UniHub Perf Staff",
      role: "STAFF",
    },
  });
  if (
    createRes.status !== 201 &&
    createRes.status !== 200 &&
    createRes.status !== 409
  ) {
    throw new Error(
      `Failed to provision staff (${createRes.status}): ${createRes.text}`,
    );
  }

  // Extract temporary password from Mailpit email
  const tempPassword = await findMailpitMessage(STAFF_EMAIL, (content) => {
    const m =
      content.match(/temporary password below to sign in:\s+([A-Za-z0-9!@#$%^&*._-]{8,})/i) ||
      content.match(/Password:\s*([A-Za-z0-9!@#$%^&*._-]{8,})/i);
    return m ? m[1].trim() : null;
  });

  if (!tempPassword) {
    throw new Error(
      `Could not find temporary password email for ${STAFF_EMAIL} in Mailpit (${MAILPIT_URL}). Is workers running?`,
    );
  }

  const exchange = await api("POST", "/api/v1/auth/password/temporary", {
    body: {
      email: STAFF_EMAIL,
      currentPassword: tempPassword,
      newPassword: PERF_PASSWORD,
    },
  });
  if (exchange.status !== 200 || !exchange.json?.data?.accessToken) {
    throw new Error(
      `Failed to exchange staff temporary password (${exchange.status}): ${exchange.text}`,
    );
  }
  console.log(`[staff] Provisioned and activated ${STAFF_EMAIL}`);
  return {
    ok: true,
    token: exchange.json.data.accessToken,
    user: exchange.json.data.user,
  };
}

async function createPublishedWorkshop(organizerToken, { title, capacity, daysFromNow }) {
  const startsAt = new Date(
    Date.now() + daysFromNow * 24 * 60 * 60 * 1000,
  ).toISOString();
  const endsAt = new Date(
    Date.now() + (daysFromNow * 24 + 3) * 60 * 60 * 1000,
  ).toISOString();

  const draft = await api("POST", "/api/v1/admin/workshops/drafts", {
    token: organizerToken,
    body: {
      title,
      description: "Automated performance test workshop created by k6 setup.",
      location: "Perf Auditorium A",
      timezone: "Asia/Ho_Chi_Minh",
      startsAt,
      endsAt,
      capacity,
      price: 0,
      currency: "USD",
    },
  });
  if (draft.status !== 201 && draft.status !== 200) {
    throw new Error(
      `Failed to create draft workshop (${draft.status}): ${draft.text}`,
    );
  }

  const ws = draft.json.data;
  const pub = await api("PATCH", `/api/v1/admin/workshops/${ws.id}/publish`, {
    token: organizerToken,
    body: { version: ws.version ?? 0 },
  });
  if (pub.status !== 200) {
    throw new Error(
      `Failed to publish workshop ${ws.id} (${pub.status}): ${pub.text}`,
    );
  }
  console.log(`[workshop] Published "${title}" (id=${ws.id}, capacity=${capacity})`);
  return pub.json.data;
}

function readStudentsFromCsv(csvPath, limit) {
  if (!fs.existsSync(csvPath)) {
    return [];
  }
  const lines = fs
    .readFileSync(csvPath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = [];
  for (let i = 1; i < lines.length && rows.length < limit; i++) {
    const [studentNumber, email, fullName] = lines[i].split(",");
    if (email && fullName) {
      rows.push({
        studentNumber: studentNumber.trim(),
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
      });
    }
  }
  return rows;
}

async function ensureStudent(student) {
  // 1. Try direct login first
  const existing = await login(student.email, PERF_PASSWORD);
  if (existing.ok) {
    return {
      email: student.email,
      token: existing.token,
      userId: existing.user?.id || null,
    };
  }

  // 2. Self-register
  const reg = await api("POST", "/api/v1/auth/register", {
    body: {
      email: student.email,
      password: PERF_PASSWORD,
      fullName: student.fullName,
    },
  });
  if (reg.status !== 201 && reg.status !== 200 && reg.status !== 409) {
    console.warn(
      `[student] Register failed for ${student.email} (${reg.status}): ${reg.text}`,
    );
    return null;
  }

  // If already existed but inactive, resend OTP
  if (reg.status === 409) {
    await api("POST", "/api/v1/auth/otp/resend", {
      body: { email: student.email, purpose: "ACTIVATION" },
    });
  }

  // 3. Read 6-digit OTP from Mailpit
  const otp = await findMailpitMessage(student.email, (content) => {
    const m = content.match(/\b(\d{6})\b/);
    return m ? m[1] : null;
  });
  if (!otp) {
    console.warn(`[student] OTP not found in Mailpit for ${student.email}`);
    return null;
  }

  // 4. Activate
  const act = await api("POST", "/api/v1/auth/activate", {
    body: { email: student.email, otp },
  });
  if (act.status !== 200) {
    console.warn(
      `[student] Activation failed for ${student.email} (${act.status}): ${act.text}`,
    );
    return null;
  }

  // 5. Login
  const fresh = await login(student.email, PERF_PASSWORD);
  if (!fresh.ok) {
    console.warn(`[student] Login failed after activation for ${student.email}`);
    return null;
  }
  return {
    email: student.email,
    token: fresh.token,
    userId: fresh.user?.id || null,
  };
}

async function main() {
  console.log(`=== UniHub k6 Perf Setup (BASE_URL=${BASE_URL}) ===`);

  // Always fetch public browse workshops first
  const catalogRes = await api("GET", "/api/v1/workshops?size=20");
  const browseIds = (catalogRes.json?.data?.items || []).map((w) => w.id);
  console.log(`[catalog] Found ${browseIds.length} public workshops`);

  if (!ORGANIZER_EMAIL || !ORGANIZER_PASSWORD) {
    throw new Error(
      "Missing PERF_ORGANIZER_EMAIL or PERF_ORGANIZER_PASSWORD env vars.",
    );
  }

  // 1. Organizer login
  const org = await login(ORGANIZER_EMAIL, ORGANIZER_PASSWORD);
  if (!org.ok) {
    throw new Error(
      `Organizer login failed (${org.status}): ${org.body}`,
    );
  }
  console.log(`[organizer] Logged in as ${ORGANIZER_EMAIL}`);

  // 2. Staff setup
  const staff = await ensureStaff(org.token);

  // 3. Create fresh workshops for scenarios 02, 04, 05
  const runTag = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const spikeWorkshop = await createPublishedWorkshop(org.token, {
    title: `Perf Spike Workshop ${runTag}`,
    capacity: SPIKE_CAPACITY,
    daysFromNow: 10,
  });
  const attendanceWorkshop = await createPublishedWorkshop(org.token, {
    title: `Perf Attendance Workshop ${runTag}`,
    capacity: 200,
    daysFromNow: 14,
  });
  const mixedWorkshop = await createPublishedWorkshop(org.token, {
    title: `Perf Mixed Workshop ${runTag}`,
    capacity: 500,
    daysFromNow: 18,
  });

  // Assign staff to attendanceWorkshop
  const assignRes = await api(
    "POST",
    `/api/v1/admin/workshops/${attendanceWorkshop.id}/staff`,
    {
      token: org.token,
      body: { staffUserIds: [staff.user.id] },
    },
  );
  if (assignRes.status !== 200 && assignRes.status !== 201) {
    throw new Error(
      `Failed to assign staff (${assignRes.status}): ${assignRes.text}`,
    );
  }
  console.log(`[staff] Assigned to attendanceWorkshop ${attendanceWorkshop.id}`);

  // 4. Provision/login student pool
  const csvStudents = readStudentsFromCsv(STUDENT_CSV, STUDENT_LIMIT);
  console.log(
    `[students] Preparing up to ${csvStudents.length} student accounts from ${path.basename(STUDENT_CSV)}...`,
  );
  const studentTokens = [];
  for (const s of csvStudents) {
    const res = await ensureStudent(s);
    if (res) studentTokens.push(res);
  }
  console.log(`[students] Ready: ${studentTokens.length} active student tokens`);

  // 5. Pre-register up to 20 students into attendanceWorkshop for Scenario 04
  const attendanceRegistrations = [];
  for (const st of studentTokens.slice(0, 20)) {
    const reg = await api("POST", "/api/v1/registrations", {
      token: st.token,
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: { workshopId: attendanceWorkshop.id },
    });
    if (reg.status === 201 && reg.json?.data?.id) {
      attendanceRegistrations.push({
        registrationId: reg.json.data.id,
        studentEmail: st.email,
      });
    } else if (reg.status === 403) {
      console.warn(
        `[attendance-prep] ${st.email} could not register (403 — likely not linked in student_directory): ${reg.text}`,
      );
      break;
    }
  }
  console.log(
    `[attendance-prep] Pre-registered ${attendanceRegistrations.length} tickets for Scenario 04`,
  );

  // Refresh public browse list to include newly published workshops
  const refreshedCatalog = await api("GET", "/api/v1/workshops?size=20");
  const allBrowseIds = Array.from(
    new Set([
      ...browseIds,
      ...(refreshedCatalog.json?.data?.items || []).map((w) => w.id),
      spikeWorkshop.id,
      attendanceWorkshop.id,
      mixedWorkshop.id,
    ]),
  );

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const context = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    organizer: {
      email: ORGANIZER_EMAIL,
      token: org.token,
    },
    staff: {
      email: STAFF_EMAIL,
      userId: staff.user.id,
      token: staff.token,
    },
    workshops: {
      browseIds: allBrowseIds,
      spikeWorkshopId: spikeWorkshop.id,
      spikeCapacity: SPIKE_CAPACITY,
      attendanceWorkshopId: attendanceWorkshop.id,
      mixedWorkshopId: mixedWorkshop.id,
    },
    studentTokens,
    attendanceRegistrations,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(context, null, 2), "utf8");
  console.log(`\nWrote perf context to: ${OUT_FILE}`);
}

main().catch((err) => {
  console.error("\n[ERROR]", err.message);
  process.exit(1);
});
