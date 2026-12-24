import { useCallback, useEffect, useRef, useState } from "react";
import type { SseStreamState } from "@/shared/transport/sse";
import {
  startBrochureSummarySseStream,
  type BrochureSummarySseOptions,
} from "../../data/http/brochureSse";
import {
  validateBrochureFile,
  type BrochureFileValidationError,
  type BrochureSummaryJob,
} from "../../model/brochure";
import type {
  AdminWorkshopErrorCode,
  AdminWorkshopService,
} from "../../services/adminContract";

const POLL_INTERVAL_MS = 5000;

export type BrochureLoadState =
  "unsaved" | "loading" | "empty" | "ready" | "error";

export interface UseBrochureSummaryOptions {
  service: AdminWorkshopService;
  workshopId?: string;
  sseOptions?: BrochureSummarySseOptions;
  onSessionExpired: () => void;
}

export interface UseBrochureSummaryResult {
  loadState: BrochureLoadState;
  job: BrochureSummaryJob | null;
  errorCode: AdminWorkshopErrorCode | null;
  uploading: boolean;
  uploadError:
    | { kind: "client"; code: BrochureFileValidationError }
    | { kind: "server"; code: AdminWorkshopErrorCode; detail?: string }
    | null;
  sseState: SseStreamState;
  polling: boolean;
  refresh: () => Promise<void>;
  upload: (file: File) => Promise<boolean>;
  clearUploadError: () => void;
}

export function useBrochureSummary({
  service,
  workshopId,
  sseOptions,
  onSessionExpired,
}: UseBrochureSummaryOptions): UseBrochureSummaryResult {
  const [loadState, setLoadState] = useState<BrochureLoadState>(
    workshopId ? "loading" : "unsaved",
  );
  const [job, setJob] = useState<BrochureSummaryJob | null>(null);
  const [errorCode, setErrorCode] = useState<AdminWorkshopErrorCode | null>(
    null,
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] =
    useState<UseBrochureSummaryResult["uploadError"]>(null);
  const [sseState, setSseState] = useState<SseStreamState>("manual");
  const fetchAbortRef = useRef<AbortController | null>(null);

  const fetchLatest = useCallback(
    async (silent = false) => {
      if (!workshopId) return;
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      if (!silent) {
        setLoadState("loading");
        setErrorCode(null);
      }

      const result = await service.getBrochureSummaryJob(
        workshopId,
        controller.signal,
      );
      if (controller.signal.aborted) return;

      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        if (result.code === "not-found") {
          setJob(null);
          setErrorCode(null);
          setLoadState("empty");
          return;
        }
        if (!silent) {
          setErrorCode(result.code);
          setLoadState("error");
        }
        return;
      }

      setJob(result.job);
      setErrorCode(null);
      setLoadState("ready");
    },
    [service, workshopId, onSessionExpired],
  );

  useEffect(() => {
    if (!workshopId) return;
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    void service
      .getBrochureSummaryJob(workshopId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result.ok) {
          if (result.code === "unauthorized") {
            onSessionExpired();
            return;
          }
          if (result.code === "not-found") {
            setJob(null);
            setErrorCode(null);
            setLoadState("empty");
            return;
          }
          setErrorCode(result.code);
          setLoadState("error");
          return;
        }
        setJob(result.job);
        setErrorCode(null);
        setLoadState("ready");
      });
    return () => {
      controller.abort();
    };
  }, [service, workshopId, onSessionExpired]);

  const effectiveLoadState: BrochureLoadState = !workshopId
    ? "unsaved"
    : loadState;
  const effectiveJob = !workshopId ? null : job;
  const isProcessing =
    effectiveLoadState === "ready" && effectiveJob?.status === "PROCESSING";
  const currentJobId = effectiveJob?.jobId ?? null;

  useEffect(() => {
    if (!workshopId || !sseOptions || !isProcessing) {
      return;
    }
    const controller = new AbortController();
    startBrochureSummarySseStream(
      sseOptions,
      workshopId,
      {
        onStateChange: (next) => {
          if (!controller.signal.aborted) {
            setSseState(next);
          }
        },
        onEvent: (event) => {
          if (controller.signal.aborted) return;
          if (currentJobId && event.jobId !== currentJobId) return;
          setJob((prev) => {
            if (!prev) return prev;
            if (event.type === "ai.summary.completed") {
              return {
                ...prev,
                status: "COMPLETED",
                resultText: event.resultText,
                errorMessage: null,
                completedAt: new Date().toISOString(),
              };
            }
            return {
              ...prev,
              status: "FAILED",
              errorMessage: event.errorMessage,
              completedAt: new Date().toISOString(),
            };
          });
        },
      },
      controller.signal,
    );
    return () => {
      controller.abort();
    };
  }, [workshopId, sseOptions, isProcessing, currentJobId]);

  const shouldPoll =
    Boolean(workshopId) &&
    isProcessing &&
    (!sseOptions || sseState === "manual" || sseState === "reconnecting");

  useEffect(() => {
    if (!shouldPoll) return;
    const timer = setInterval(() => {
      void fetchLatest(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [shouldPoll, fetchLatest]);

  const upload = useCallback(
    async (file: File): Promise<boolean> => {
      if (!workshopId || uploading) return false;
      setUploadError(null);

      const validationError = validateBrochureFile(file);
      if (validationError) {
        setUploadError({ kind: "client", code: validationError });
        return false;
      }

      setUploading(true);
      const result = await service.uploadBrochure(workshopId, file);
      setUploading(false);

      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return false;
        }
        setUploadError({
          kind: "server",
          code: result.code,
          detail: result.detail,
        });
        if (result.code === "conflict") {
          void fetchLatest(true);
        }
        return false;
      }

      setJob({
        jobId: result.job.jobId,
        brochureId: result.job.brochureId,
        workshopId,
        status: "PROCESSING",
        resultText: null,
        errorMessage: null,
        attempts: 0,
        completedAt: null,
        createdAt: result.job.createdAt,
        fileName: file.name,
        byteSize: file.size,
        uploadedAt: result.job.createdAt,
      });
      setErrorCode(null);
      setLoadState("ready");
      return true;
    },
    [workshopId, uploading, service, onSessionExpired, fetchLatest],
  );

  return {
    loadState: effectiveLoadState,
    job: effectiveJob,
    errorCode,
    uploading,
    uploadError,
    sseState,
    polling: shouldPoll,
    refresh: () => fetchLatest(false),
    upload,
    clearUploadError: () => setUploadError(null),
  };
}
