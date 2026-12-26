import http from "k6/http";
import { check } from "k6";
import { Counter, Rate } from "k6/metrics";
import { BASE_URL } from "../config/env.js";
import { jsonHeaders } from "../lib/http-helpers.js";

const authAllowed = new Counter("auth_tier_allowed_before_limit");
const auth429 = new Counter("auth_tier_429_blocked");
const defaultAllowed = new Counter("default_tier_allowed_before_limit");
const default429 = new Counter("default_tier_429_blocked");
const rateLimitHeadersOk = new Rate("rate_limit_headers_valid");

http.setResponseCallback(http.expectedStatuses(200, 401, 429));

export function setup() {
  // Generated once in setup() so all VUs share the exact same IP per tier
  const runOctet = Math.floor(Math.random() * 200) + 20;
  return {
    authIp: `10.220.${runOctet}.1`,
    defaultIp: `10.220.${runOctet}.2`,
  };
}

export const options = {
  scenarios: {
    auth_tier_burst: {
      executor: "shared-iterations",
      vus: 5,
      iterations: 35, // Auth tier limit is 20 req / 60s -> expect ~15 HTTP 429s
      maxDuration: "30s",
      exec: "authBurst",
    },
    default_tier_burst: {
      executor: "shared-iterations",
      vus: 10,
      iterations: 130, // Default tier limit is 100 req / 60s -> expect ~30 HTTP 429s
      maxDuration: "30s",
      exec: "defaultBurst",
    },
  },
  thresholds: {
    http_req_failed: ["rate==0"],
    auth_tier_429_blocked: ["count>=5"],
    default_tier_429_blocked: ["count>=10"],
    rate_limit_headers_valid: ["rate==1.0"],
  },
};

export function authBurst(data) {
  const res = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({
      email: "nonexistent.rate.test@unihub.edu.vn",
      password: "WrongPassword@123",
    }),
    {
      headers: jsonHeaders(null, { "X-Forwarded-For": data.authIp }),
      tags: { tier: "auth" },
    },
  );

  const hasHeaders =
    res.headers["X-Ratelimit-Limit"] !== undefined &&
    res.headers["X-Ratelimit-Remaining"] !== undefined;
  rateLimitHeadersOk.add(hasHeaders);

  if (res.status === 429) {
    auth429.add(1);
    check(res, {
      "auth 429 has Retry-After header": (r) =>
        r.headers["Retry-After"] !== undefined,
      "auth tier limit is 20": (r) => r.headers["X-Ratelimit-Limit"] === "20",
    });
  } else {
    authAllowed.add(1);
    check(res, {
      "auth non-429 returns 401": (r) => r.status === 401,
    });
  }
}

export function defaultBurst(data) {
  const res = http.get(`${BASE_URL}/api/v1/workshops?size=5`, {
    headers: jsonHeaders(null, { "X-Forwarded-For": data.defaultIp }),
    tags: { tier: "default" },
  });

  const hasHeaders =
    res.headers["X-Ratelimit-Limit"] !== undefined &&
    res.headers["X-Ratelimit-Remaining"] !== undefined;
  rateLimitHeadersOk.add(hasHeaders);

  if (res.status === 429) {
    default429.add(1);
    check(res, {
      "default 429 has Retry-After header": (r) =>
        r.headers["Retry-After"] !== undefined,
      "default tier limit is 100": (r) =>
        r.headers["X-Ratelimit-Limit"] === "100",
    });
  } else {
    defaultAllowed.add(1);
    check(res, {
      "default non-429 returns 200": (r) => r.status === 200,
    });
  }
}
