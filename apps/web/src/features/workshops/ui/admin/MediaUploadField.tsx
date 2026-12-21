import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { fieldError } from "@/shared/ui/styles";
import {
  isSafeHttpUrl,
  validateImageFile,
  type MediaAssetType,
} from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface MediaUploadFieldProps {
  label: string;
  value: string;
  assetType: MediaAssetType;
  service: AdminWorkshopService;
  onChange: (url: string) => void;
  onSessionExpired: () => void;
  compact?: boolean;
  externalError?: string;
}

export function MediaUploadField({
  label,
  value,
  assetType,
  service,
  onChange,
  onSessionExpired,
  compact = false,
  externalError,
}: MediaUploadFieldProps) {
  const { t } = useLocale();
  const inputId = useId();
  const errorId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError ?? externalError ?? null;
  const hasPreview = value.trim() !== "" && isSafeHttpUrl(value.trim());

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    const validation = validateImageFile(file);
    if (validation) {
      setLocalError(
        validation === "too-large"
          ? t("adminWorkshopErrorImageSize")
          : validation === "empty"
            ? t("adminWorkshopErrorImageEmpty")
            : t("adminWorkshopErrorImageType"),
      );
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setUploading(true);
    const result = await service.uploadMedia(file, assetType);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      setLocalError(result.detail || t("adminWorkshopsLoadError"));
      return;
    }
    onChange(result.media.url);
  };

  const hiddenInput = (
    <input
      ref={fileRef}
      id={inputId}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      aria-invalid={errorMessage ? "true" : undefined}
      aria-describedby={errorMessage ? errorId : undefined}
      disabled={uploading}
      onChange={(event) => {
        void handleFileChange(event.target.files?.[0]);
      }}
    />
  );

  if (compact) {
    return (
      <div className="flex flex-col items-center gap-1.5">
        {hiddenInput}
        <div className="relative">
          <button
            type="button"
            aria-label={label}
            title={
              hasPreview
                ? t("adminWorkshopEditorReplaceImage")
                : t("adminWorkshopEditorUploadImage")
            }
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="grid size-20 place-items-center overflow-hidden rounded-full border-2 border-dashed border-field-line bg-canvas text-muted transition-colors hover:border-brand hover:bg-tint/40"
          >
            {hasPreview ? (
              <img src={value} alt="" className="size-full object-cover" />
            ) : (
              <ImagePlus size={22} aria-hidden="true" />
            )}
          </button>
          {hasPreview && (
            <button
              type="button"
              aria-label={t("adminWorkshopEditorRemoveImage")}
              title={t("adminWorkshopEditorRemoveImage")}
              disabled={uploading}
              onClick={() => {
                setLocalError(null);
                onChange("");
              }}
              className="absolute -right-1 -top-1 grid size-6 cursor-pointer place-items-center rounded-full border border-danger/40 bg-surface text-danger shadow-sm transition-colors hover:border-danger hover:bg-danger/10"
            >
              <Trash2 size={12} aria-hidden="true" />
            </button>
          )}
        </div>
        {uploading && (
          <span className="text-xs text-muted">
            {t("adminWorkshopEditorUploading")}
          </span>
        )}
        {errorMessage && (
          <span id={errorId} className={fieldError} role="alert">
            {errorMessage}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {label}
      </label>
      {hiddenInput}
      {hasPreview ? (
        <div className="space-y-3">
          <div className="aspect-[16/9] max-h-80 w-full overflow-hidden rounded-2xl border-2 border-dashed border-line bg-canvas">
            <img
              src={value}
              alt=""
              className="size-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-field-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-tint disabled:opacity-60"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" />
              {uploading
                ? t("adminWorkshopEditorUploading")
                : t("adminWorkshopEditorReplaceImage")}
            </button>
            <button
              type="button"
              className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-danger bg-transparent px-3.5 py-1.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
              disabled={uploading}
              onClick={() => {
                setLocalError(null);
                onChange("");
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t("adminWorkshopEditorRemoveImage")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-field-line bg-canvas/60 px-6 py-10 text-center transition-colors hover:border-brand hover:bg-tint/40"
        >
          <span className="grid size-12 place-items-center rounded-full bg-tint text-brand">
            <Upload size={22} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold text-ink">
            {uploading
              ? t("adminWorkshopEditorUploading")
              : t("adminWorkshopEditorUploadImage")}
          </span>
          <span className="text-xs text-muted">PNG, JPEG, WebP · Max 5 MB</span>
        </button>
      )}
      {errorMessage && (
        <span id={errorId} className={fieldError} role="alert">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
