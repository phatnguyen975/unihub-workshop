import { useCallback, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { useLocale } from "@/shared/ui/useLocale";
import type { IngestionJobReport, RejectArtifactUrl } from "../model/ingestion";
import type { IngestionReportService } from "../services/contract";

function triggerSafeDownload(url: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.rel = "noopener noreferrer";
  anchor.target = "_blank";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function useArtifactDownload({
  service,
  onSessionExpired,
  onNotFound,
}: {
  service: IngestionReportService;
  onSessionExpired: () => void;
  onNotFound?: () => void;
}) {
  const { t } = useLocale();
  const [artifactLinks, setArtifactLinks] = useState<
    Record<string, RejectArtifactUrl>
  >({});
  const [downloadingJobId, setDownloadingJobId] = useState<string | null>(null);
  const [artifactError, setArtifactError] = useState<{
    jobId: string;
    messageKey: string;
  } | null>(null);
  const inFlight = useRef(false);

  const downloadArtifact = useCallback(
    async (report: IngestionJobReport) => {
      if (!report.artifactAvailable || inFlight.current) return;
      inFlight.current = true;
      setDownloadingJobId(report.id);
      setArtifactError(null);

      const result = await service.getRejectArtifactUrl(report.id);

      inFlight.current = false;
      setDownloadingJobId(null);

      if (result.kind === "ok") {
        setArtifactLinks((prev) => ({
          ...prev,
          [report.id]: result.artifact,
        }));
        triggerSafeDownload(result.artifact.downloadUrl);
        toast.success(t("ingestionDownloadStarted"));
        return;
      }

      if (result.error === "unauthorized") {
        onSessionExpired();
        return;
      }

      if (result.error === "not_found") {
        setArtifactError({
          jobId: report.id,
          messageKey: "ingestionErrorNotFound",
        });
        toast.error(t("ingestionErrorNotFound"));
        onNotFound?.();
        return;
      }

      const messageKey =
        result.error === "rate_limited"
          ? "ingestionErrorRateLimited"
          : result.error === "offline"
            ? "ingestionErrorOffline"
            : "ingestionErrorArtifact";
      setArtifactError({ jobId: report.id, messageKey });
      toast.error(t(messageKey));
    },
    [service, onSessionExpired, onNotFound, t],
  );

  return {
    artifactLinks,
    downloadingJobId,
    artifactError,
    downloadArtifact,
    clearArtifactError: () => setArtifactError(null),
  };
}
