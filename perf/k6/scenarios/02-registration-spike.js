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

const regCreated = new Counter("registration_201_created");
const regConflict = new Counter("registration_409_conflict");
const regRateLimited = new Counter("registration_429_rate_limited");
const regIdempotentReplay = new Counter("registration_idempotent_replay");
const regServerError = new Counter("registration_5xx_error");

const perfContext = loadPerfContext();
const studentCount = perfContext?.studentTokens?.length || 1;
const vus = __ENV.VUS
  ? parseInt(__ENV.VUS, 10)
  : PROFILE === "spike"
    ? Math.min(studentCount, 500)
    : Math.min(studentCount, 40);

// 201 (registered), 409 (sold out / already registered), 429 (rate limited) are expected outcomes.
http.setResponseCallback(http.expectedStatuses(200, 201, 409, 429));

export const options = {
  scenarios: {
    registration_race: {
      executor: "per-vu-iterations",
      vus,
      iterations: 1,
      maxDuration: "2m",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    registration_5xx_error: ["count==0"],
    // 40 concurrent write transactions against Neon Primary over WAN
    "http_req_duration{endpoint:register}": ["p(95)<3500"],
  },
};

export function setup() {
  if (!perfContext || !perfContext.workshops?.spikeWorkshopId) {
    fail(
      "Missing perf-context.json. Run: node perf/k6/scripts/setup-perf-data.mjs",
    );
  }
  if (!perfContext.studentTokens || perfContext.studentTokens.length === 0) {
    fail("No studentTokens found in perf-context.json.");
  }
  return {
    workshopId: perfContext.workshops.spikeWorkshopId,
    capacity: perfContext.workshops.spikeCapacity,
    organizerToken: perfContext.organizer.token,
    students: perfContext.studentTokens,
  };
}

export default function (data) {
  const student = data.students[(__VU - 1) % data.students.length];
  const idempotencyKey = uuidv4();
  const payload = JSON.stringify({ workshopId: data.workshopId });
  const headers = jsonHeaders(student.token, {
    "Idempotency-Key": idempotencyKey,
    "X-Forwarded-For": virtualIp(__VU),
  });

  // Slight jitter so VUs hit within a tight flash-sale window
  sleep(Math.random() * 0.3);

  const res = http.post(`${BASE_URL}/api/v1/registrations`, payload, {
    headers,
    tags: { endpoint: "register" },
  });

  if (res.status === 201) {
    regCreated.add(1);
    // 25% of successful students immediately retry with the SAME Idempotency-Key
    if (__VU % 4 === 0) {
      const replay = http.post(`${BASE_URL}/api/v1/registrations`, payload, {
        headers,
        tags: { endpoint: "register_replay" },
      });
      const firstId = parseJsonSafe(res)?.data?.id;
      const replayId = parseJsonSafe(replay)?.data?.id;
      check(replay, {
        "idempotent replay returns 201 or 200": (r) =>
          r.status === 201 || r.status === 200,
        "idempotent replay preserves registration id": () =>
          Boolean(firstId && firstId === replayId),
      });
      regIdempotentReplay.add(1);
    }
  } else if (res.status === 409) {
    regConflict.add(1);
  } else if (res.status === 429) {
    regRateLimited.add(1);
  } else if (res.status >= 500) {
    regServerError.add(1);
  }

  check(res, {
    "registration status is 201, 409, or 429": (r) =>
      r.status === 201 || r.status === 409 || r.status === 429,
  });
}

export function teardown(data) {
  const res = http.get(
    `${BASE_URL}/api/v1/admin/workshops/${data.workshopId}/registrations/summary`,
    {
      headers: jsonHeaders(data.organizerToken, {
        "X-Forwarded-For": "10.200.250.1",
      }),
    },
  );
  const body = parseJsonSafe(res);
  const summary = body?.data;
  if (!summary) {
    console.error(`[teardown] Failed to fetch registration summary (${res.status})`);
    return;
  }
  const allocated = (summary.confirmedCount || 0) + (summary.pendingCount || 0);
  console.log(
    `[teardown] Spike workshop ${data.workshopId}: capacity=${summary.capacity}, confirmed=${summary.confirmedCount}, pending=${summary.pendingCount}, available=${summary.availableSeats}`,
  );
  if (allocated > summary.capacity) {
    fail(
      `OVERSELL DETECTED! allocated=${allocated} > capacity=${summary.capacity}`,
    );
  }
}
