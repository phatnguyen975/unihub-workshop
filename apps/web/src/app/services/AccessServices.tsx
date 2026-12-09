import { AccessFeedback } from "../providers/AccessFeedback";
import { useState, lazy, Suspense } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AccessController, IdentityProvider } from "@/features/identity";
import { readRuntimeConfig } from "../config/runtime";
import {
  createAccessComposition,
  createMockAccessComposition,
} from "./composition";
import type { PropsWithChildren } from "react";
const ReviewTools = import.meta.env.DEV
  ? lazy(() => import("../review/ReviewTools"))
  : null;
export function AccessServices({ children }: PropsWithChildren) {
  const query = useQueryClient();
  const [composition] = useState(() =>
    import.meta.env.MODE === "test"
      ? createMockAccessComposition()
      : createAccessComposition(readRuntimeConfig()),
  );
  const [controller] = useState(
    () =>
      new AccessController(
        composition.service,
        () => {
          void query.cancelQueries();
          query.removeQueries();
        },
        composition.settings,
      ),
  );
  return (
    <IdentityProvider controller={controller}>
      <AccessFeedback />
      {children}
      {ReviewTools && composition.mock && (
        <Suspense fallback={null}>
          <ReviewTools service={composition.mock} controller={controller} />
        </Suspense>
      )}
    </IdentityProvider>
  );
}
