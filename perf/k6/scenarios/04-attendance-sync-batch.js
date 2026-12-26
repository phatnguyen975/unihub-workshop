import http from "k6/http";
import { check, fail, sleep } from "k6";
import { Counter } from "k6/metrics";
import { BASE_URL, PROFILE, loadPerfContext } from "../config/env.js";
import {
  jsonHeaders,
  parseJsonSafe,
  uuidv4,
  virtualIp,
} from "../lib/http-helpers.js";

const outcomeSuccess = new Counter("attendance_outcome_success");
const outcomeAlreadyUsed = new Counter("attendance_outcome_already_used");
const outcomeInvalid = new Counter("attendance_outcome_invalid_ticket");

const perfContext = loadPerfContext();
const vus = __ENV.VUS
  ? parseInt(__ENV.VUS, 10)
  : PROFILE === "spike"
    ? 20
    : PROFILE === "load"
      ? 10
      : 4;
const iterations = PROFILE === "smoke" ? 8 : 30;

// 207 Multi-Status is the success status for batch attendance sync.
http.setResponseCallback(http.expectedStatuses(207, 429));

export const options = {
  scenarios: {
    staff_sync_batches: {
      executor: "shared-iterations",
      vus,
      iterations,
      maxDuration: "2m",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:attendance_sync}": ["p(95)<1500"],
    attendance_outcome_invalid_ticket: ["count>0"],
  },
};

export function setup() {
  if (!perfContext || !perfContext.workshops?.attendanceWorkshopId) {
    fail(
      "Missing perf-context.json. Run: node perf/k6/scripts/setup-perf-data.mjs",
    );
  }
  if (!perfContext.staff?.token) {
    fail("No staff token found in perf-context.json.");
  }
  return {
    workshopId: perfContext.workshops.attendanceWorkshopId,
    staffToken: perfContext.staff.token,
    registrations: perfContext.attendanceRegistrations || [],
  };
}

export default function (data) {
  const nowIso = new Date().toISOString();
  const entries = [];

  // Include 2 real registrations (first scan -> SUCCESS, later scans -> ALREADY_USED)
  if (data.registrations.length > 0) {
    const idx1 = (__ITER * 2) % data.registrations.length;
    const idx2 = (__ITER * 2 + 1) % data.registrations.length;
    entries.push({
      syncId: uuidv4(),
      registrationId: data.registrations[idx1].registrationId,
      scannedAt: nowIso,
    });
    entries.push({
      syncId: uuidv4(),
      registrationId: data.registrations[idx2].registrationId,
      scannedAt: nowIso,
    });
  }

  // Always include 1 non-existent registration UUID -> INVALID_TICKET
  entries.push({
    syncId: uuidv4(),
    registrationId: uuidv4(),
    scannedAt: nowIso,
  });

  const res = http.post(
    `${BASE_URL}/api/v1/workshops/${data.workshopId}/attendances/sync`,
    JSON.stringify({
      deviceId: `k6-scanner-vu-${__VU}`,
      entries,
    }),
    {
      headers: jsonHeaders(data.staffToken, {
        "Idempotency-Key": uuidv4(),
        "X-Forwarded-For": virtualIp(__VU),
      }),
      tags: { endpoint: "attendance_sync" },
    },
  );

  check(res, {
    "attendance sync returns 207 or 429": (r) =>
      r.status === 207 || r.status === 429,
  });

  if (res.status === 207) {
    const body = parseJsonSafe(res);
    const items = body?.data || [];
    for (const item of items) {
      const verdict = item.status || item.outcome || "";
      if (verdict === "SUCCESS") outcomeSuccess.add(1);
      else if (verdict === "ALREADY_USED") outcomeAlreadyUsed.add(1);
      else if (verdict === "INVALID_TICKET") outcomeInvalid.add(1);
    }
  }

  sleep(0.5);
}
