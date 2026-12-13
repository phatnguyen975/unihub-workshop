import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  statusExplanationKeys,
  ticketCode,
  ticketFilename,
  ticketVisible,
} from "../model/ticket";
import { hasEnded, type RegistrationDetail } from "../model/wallet";
import type { WalletDownloadCheckResult } from "../services/contract";
import { btn } from "@/shared/ui/styles";

export interface QrTicketProps {
  detail: RegistrationDetail;
  now: number;
  onBeforeDownload?: () => Promise<WalletDownloadCheckResult>;
  onSessionExpired?: () => void;
}

export function QrTicket({
  detail,
  now,
  onBeforeDownload,
  onSessionExpired,
}: QrTicketProps) {
  const { t } = useLocale();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<
    { kind: "success"; filename: string } | { kind: "error" } | null
  >(null);
  const [downloading, setDownloading] = useState(false);

  const ended = hasEnded(detail, now);
  const showQr = ticketVisible(detail, now);
  const explanation = statusExplanationKeys(detail, ended);

  useEffect(() => {
    let active = true;
    if (!showQr || !detail.ticket) {
      return;
    }

    const code = ticketCode(detail.ticket);
    void QRCode.toDataURL(code, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [detail, showQr]);

  if (!showQr) {
    return (
      <section
        className="wallet-qr-panel flex flex-col items-center gap-[0.85rem] rounded-[0.9rem] border border-line bg-surface p-5 text-center"
        aria-labelledby="ticket-panel-title"
      >
        <h2 id="ticket-panel-title">{t("walletNoTicketTitle")}</h2>
        {explanation && (
          <>
            <h3>{t(explanation.title)}</h3>
            <p>{t(explanation.text)}</p>
          </>
        )}
      </section>
    );
  }

  const handleDownload = async () => {
    if (!detail.ticket || downloading) return;
    setDownloading(true);
    setDownloadStatus(null);
    try {
      if (onBeforeDownload) {
        const check = await onBeforeDownload();
        if (check.kind === "session-expired") {
          onSessionExpired?.();
          return;
        }
        if (check.kind === "download-failed") {
          setDownloadStatus({ kind: "error" });
          return;
        }
      }

      const dataUrl =
        qrDataUrl ??
        (await QRCode.toDataURL(ticketCode(detail.ticket), {
          width: 440,
          margin: 2,
          errorCorrectionLevel: "M",
        }));
      const filename = ticketFilename(detail.id);
      const anchor = document.createElement("a");
      anchor.href = dataUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setDownloadStatus({ kind: "success", filename });
    } catch {
      setDownloadStatus({ kind: "error" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section
      className="wallet-qr-panel flex flex-col items-center gap-[0.85rem] rounded-[0.9rem] border border-line bg-surface p-5 text-center"
      aria-labelledby="ticket-panel-title"
    >
      <h2 id="ticket-panel-title">{t("walletQrTitle")}</h2>
      <div className="wallet-qr-frame inline-flex items-center justify-center rounded-xl border border-[#d9e1ea] bg-white p-3">
        {qrDataUrl && (
          <img
            className="block h-[220px] w-[220px] max-w-full"
            src={qrDataUrl}
            alt={t("walletQrAlt").replace("{title}", detail.title)}
            width={220}
            height={220}
          />
        )}
      </div>

      <button
        type="button"
        className={btn}
        disabled={downloading}
        onClick={() => void handleDownload()}
      >
        <Download size={16} aria-hidden="true" />
        <span>{t("walletDownloadQr")}</span>
      </button>

      {downloadStatus?.kind === "success" && (
        <p role="status" aria-live="polite">
          {t("walletDownloadSuccess").replace(
            "{filename}",
            downloadStatus.filename,
          )}
        </p>
      )}
      {downloadStatus?.kind === "error" && (
        <p
          className="wallet-continuation-error m-0 text-[0.9rem] text-[#b91c1c] dark:text-[#fecaca]"
          role="alert"
        >
          {t("walletDownloadFailed")}
        </p>
      )}
    </section>
  );
}
