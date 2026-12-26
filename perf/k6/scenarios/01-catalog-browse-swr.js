import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";
import { BASE_URL, PROFILE, buildStages, loadPerfContext } from "../config/env.js";
import {
  jsonHeaders,
  parseJsonSafe,
  pickRandom,
  virtualIp,
} from "../lib/http-helpers.js";

const processedByNode1 = new Counter("processed_by_backend_1");
const processedByNode2 = new Counter("processed_by_backend_2");
const processedByOther = new Counter("processed_by_other");

const perfContext = loadPerfContext();

const isSpike = PROFILE === "spike";

export const options = {
  stages: buildStages({ smoke: 10, load: 150, spike: 500 }),
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:catalog_list}": isSpike
      ? ["p(95)<750", "p(99)<1200"]
      : ["p(95)<500", "p(99)<1000"],
    "http_req_duration{endpoint:catalog_search}": isSpike
      ? ["p(95)<750", "p(99)<1200"]
      : ["p(95)<600", "p(99)<1200"],
    // workshop_detail queries Neon Read Replica over WAN (HikariCP pool=10/node)
    "http_req_duration{endpoint:workshop_detail}": isSpike
      ? ["p(95)<3000", "p(99)<4000"]
      : ["p(95)<500", "p(99)<1000"],
  },
};

export function setup() {
  if (perfContext?.workshops?.browseIds?.length > 0) {
    return { workshopIds: perfContext.workshops.browseIds };
  }
  const res = http.get(`${BASE_URL}/api/v1/workshops?size=20`, {
    headers: jsonHeaders(null, { "X-Forwarded-For": "10.200.0.1" }),
  });
  const body = parseJsonSafe(res);
  const workshopIds = (body?.data?.items || []).map((item) => item.id);
  return { workshopIds };
}

function trackNode(body) {
  const node = body?.metadata?.processedBy || "";
  if (node.includes("backend-1")) {
    processedByNode1.add(1);
  } else if (node.includes("backend-2")) {
    processedByNode2.add(1);
  } else {
    processedByOther.add(1);
  }
}

const SEARCH_QUERIES = ["Fedora", "Workshop", "Masterclass", "Perf", ""];

export default function (data) {
  const headers = jsonHeaders(null, {
    "X-Forwarded-For": virtualIp(__VU),
  });

  // 1. Public catalog listing (SWR cache-aside path)
  const listRes = http.get(`${BASE_URL}/api/v1/workshops?size=12`, {
    headers,
    tags: { endpoint: "catalog_list" },
  });
  const listBody = parseJsonSafe(listRes);
  check(listRes, {
    "catalog list status 200": (r) => r.status === 200,
    "catalog list success true": () => listBody?.success === true,
  });
  trackNode(listBody);

  // 2. Keyword / filter search
  const q = pickRandom(SEARCH_QUERIES);
  const searchUrl = q
    ? `${BASE_URL}/api/v1/workshops?q=${encodeURIComponent(q)}&size=10`
    : `${BASE_URL}/api/v1/workshops?priceType=FREE&size=10`;
  const searchRes = http.get(searchUrl, {
    headers,
    tags: { endpoint: "catalog_search" },
  });
  const searchBody = parseJsonSafe(searchRes);
  check(searchRes, {
    "catalog search status 200": (r) => r.status === 200,
  });
  trackNode(searchBody);

  // 3. Public workshop detail (Read Replica path)
  const workshopId = pickRandom(data.workshopIds);
  if (workshopId) {
    const detailRes = http.get(`${BASE_URL}/api/v1/workshops/${workshopId}`, {
      headers,
      tags: { endpoint: "workshop_detail" },
    });
    const detailBody = parseJsonSafe(detailRes);
    check(detailRes, {
      "workshop detail status 200": (r) => r.status === 200,
      "workshop detail id matches": () => detailBody?.data?.id === workshopId,
    });
    trackNode(detailBody);
  }

  sleep(0.5 + Math.random() * 1.0);
}
