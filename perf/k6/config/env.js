export const BASE_URL = (__ENV.BASE_URL || "http://localhost").replace(
  /\/+$/,
  "",
);

export const PROFILE = (__ENV.PROFILE || "smoke").toLowerCase();

/**
 * Returns k6 ramping-vus stages for smoke, load, or spike profiles.
 * Override peak VUs anytime with -e VUS=300.
 */
export function buildStages(defaults = { smoke: 10, load: 150, spike: 500 }) {
  const envVus = __ENV.VUS ? parseInt(__ENV.VUS, 10) : null;

  if (PROFILE === "load") {
    const target = envVus || defaults.load;
    return [
      { duration: __ENV.RAMP_UP || "30s", target },
      { duration: __ENV.HOLD || "2m", target },
      { duration: __ENV.RAMP_DOWN || "30s", target: 0 },
    ];
  }

  if (PROFILE === "spike") {
    const target = envVus || defaults.spike;
    return [
      { duration: __ENV.RAMP_UP || "20s", target },
      { duration: __ENV.HOLD || "1m30s", target },
      { duration: __ENV.RAMP_DOWN || "20s", target: 0 },
    ];
  }

  // Default: smoke
  const target = envVus || defaults.smoke;
  return [
    { duration: __ENV.RAMP_UP || "10s", target },
    { duration: __ENV.HOLD || "20s", target },
    { duration: __ENV.RAMP_DOWN || "5s", target: 0 },
  ];
}

/**
 * Loads the runtime-generated perf context produced by scripts/setup-perf-data.mjs.
 * Returns null if the file has not been generated yet.
 */
export function loadPerfContext() {
  const contextPath =
    __ENV.PERF_CONTEXT_PATH ||
    import.meta.resolve("../.generated/perf-context.json");
  try {
    return JSON.parse(open(contextPath));
  } catch (_) {
    return null;
  }
}
