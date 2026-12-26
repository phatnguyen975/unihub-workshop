import http from "k6/http";
import { check, fail, sleep } from "k6";
import { BASE_URL, PROFILE, loadPerfContext } from "../config/env.js";
import {
  jsonHeaders,
  parseJsonSafe,
  pickRandom,
  uuidv4,
  virtualIp,
} from "../lib/http-helpers.js";

const perfContext = loadPerfContext();

const TOTAL_VUS = __ENV.VUS
  ? parseInt(__ENV.VUS, 10)
  : PROFILE === "spike"
    ? 500
    : PROFILE === "load"
      ? 200
      : 20;

const BROWSE_VUS = Math.max(1, Math.round(TOTAL_VUS * 0.7));
const STUDENT_VUS = Math.max(1, Math.round(TOTAL_VUS * 0.2));
const SSE_VUS = Math.max(1, Math.round(TOTAL_VUS * 0.05));
const ORGANIZER_VUS = Math.max(1, TOTAL_VUS - BROWSE_VUS - STUDENT_VUS - SSE_VUS);

const RAMP_UP =
  __ENV.RAMP_UP || (PROFILE === "smoke" ? "10s" : "25s");
const HOLD =
  __ENV.HOLD || (PROFILE === "smoke" ? "25s" : PROFILE === "load" ? "2m" : "1m30s");
const RAMP_DOWN =
  __ENV.RAMP_DOWN || (PROFILE === "smoke" ? "5s" : "20s");

function stagesFor(target) {
  return [
    { duration: RAMP_UP, target },
    { duration: HOLD, target },
    { duration: RAMP_DOWN, target: 0 },
  ];
}

// 409 (already registered / sold out) & 429 (rate limited) are acceptable under load
http.setResponseCallback(http.expectedStatuses(200, 201, 409, 429));

export const options = {
  scenarios: {
    browse_catalog: {
      executor: "ramping-vus",
      stages: stagesFor(BROWSE_VUS),
      exec: "browseCatalog",
    },
    student_activity: {
      executor: "ramping-vus",
      stages: stagesFor(STUDENT_VUS),
      exec: "studentActivity",
    },
    sse_listeners: {
      executor: "ramping-vus",
      stages: stagesFor(SSE_VUS),
      exec: "sseListener",
    },
    organizer_monitoring: {
      executor: "ramping-vus",
      stages: stagesFor(ORGANIZER_VUS),
      exec: "organizerMonitoring",
    },
  },
  thresholds: {
    "http_req_failed{scenario:browse_catalog}": ["rate<0.01"],
    "http_req_duration{scenario:browse_catalog}":
      PROFILE === "spike" ? ["p(95)<3000"] : ["p(95)<800"],
    "http_req_failed{scenario:student_activity}": ["rate<0.02"],
    "http_req_failed{scenario:organizer_monitoring}": ["rate<0.01"],
    "http_req_duration{scenario:organizer_monitoring}":
      PROFILE === "spike" ? ["p(95)<3000"] : ["p(95)<800"],
  },
};

export function setup() {
  if (!perfContext || !perfContext.workshops?.mixedWorkshopId) {
    fail(
      "Missing perf-context.json. Run: node perf/k6/scripts/setup-perf-data.mjs",
    );
  }
  return {
    browseIds: perfContext.workshops.browseIds || [],
    mixedWorkshopId: perfContext.workshops.mixedWorkshopId,
    organizerToken: perfContext.organizer.token,
    students: perfContext.studentTokens || [],
  };
}

export function browseCatalog(data) {
  const headers = jsonHeaders(null, {
    "X-Forwarded-For": virtualIp(__VU, 100),
  });
  const listRes = http.get(`${BASE_URL}/api/v1/workshops?size=12`, { headers });
  check(listRes, { "browse list 200": (r) => r.status === 200 });

  const id = pickRandom(data.browseIds);
  if (id) {
    const detailRes = http.get(`${BASE_URL}/api/v1/workshops/${id}`, {
      headers,
    });
    check(detailRes, { "browse detail 200": (r) => r.status === 200 });
  }
  sleep(1 + Math.random() * 1.5);
}

export function studentActivity(data) {
  if (!data.students.length) {
    sleep(1);
    return;
  }
  const student = data.students[(__VU - 1) % data.students.length];
  const headers = jsonHeaders(student.token, {
    "X-Forwarded-For": virtualIp(__VU, 500),
  });

  const meRes = http.get(`${BASE_URL}/api/v1/registrations/me?size=10`, {
    headers,
  });
  check(meRes, { "student registrations 200 or 429": (r) => r.status === 200 || r.status === 429 });

  const notifRes = http.get(`${BASE_URL}/api/v1/notifications/unread-count`, {
    headers,
  });
  check(notifRes, { "unread count 200 or 429": (r) => r.status === 200 || r.status === 429 });

  // Attempt registration once per VU on iteration 0
  if (__ITER === 0) {
    const regRes = http.post(
      `${BASE_URL}/api/v1/registrations`,
      JSON.stringify({ workshopId: data.mixedWorkshopId }),
      {
        headers: { ...headers, "Idempotency-Key": uuidv4() },
      },
    );
    check(regRes, {
      "mixed registration 201, 409, or 429": (r) =>
        r.status === 201 || r.status === 409 || r.status === 429,
    });
  }

  sleep(1.5 + Math.random() * 1.5);
}

export function sseListener(data) {
  const token = data.students.length
    ? data.students[(__VU - 1) % data.students.length].token
    : data.organizerToken;

  // Hold SSE connection briefly (timeout closes stream cleanly so Grafana records active SSE connections)
  http.get(`${BASE_URL}/api/v1/stream/events`, {
    headers: {
      Accept: "text/event-stream",
      Authorization: `Bearer ${token}`,
      "X-Forwarded-For": virtualIp(__VU, 900),
    },
    timeout: "6s",
    tags: { endpoint: "sse_stream" },
  });
  sleep(1);
}

export function organizerMonitoring(data) {
  const headers = jsonHeaders(data.organizerToken, {
    "X-Forwarded-For": virtualIp(__VU, 1200),
  });

  const summaryRes = http.get(
    `${BASE_URL}/api/v1/admin/workshops/${data.mixedWorkshopId}/registrations/summary`,
    { headers },
  );
  const summaryBody = parseJsonSafe(summaryRes);
  check(summaryRes, {
    "organizer summary 200 or 429": (r) => r.status === 200 || r.status === 429,
    "organizer summary payload ok": (r) =>
      r.status !== 200 || summaryBody?.success === true,
  });

  const rosterRes = http.get(
    `${BASE_URL}/api/v1/admin/workshops/${data.mixedWorkshopId}/registrations?size=20`,
    { headers },
  );
  check(rosterRes, {
    "organizer roster 200 or 429": (r) => r.status === 200 || r.status === 429,
  });

  sleep(2 + Math.random());
}
