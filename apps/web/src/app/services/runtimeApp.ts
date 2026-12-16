import { readRuntimeConfig } from "../config/runtime";
import {
  createRuntimeAppComposition,
  type RuntimeAppComposition,
} from "./composition";

let cached: RuntimeAppComposition | null = null;

/**
 * Returns the single runtime application composition for this page instance.
 * Routes and the access provider share its authorized API/session store.
 */
export function getRuntimeAppComposition(): RuntimeAppComposition {
  if (!cached) {
    cached = createRuntimeAppComposition(readRuntimeConfig());
  }
  return cached;
}

/** Test-only reset for the lazy runtime singleton. */
export function resetRuntimeAppCompositionForTests(): void {
  cached = null;
}
