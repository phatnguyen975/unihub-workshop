import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { btnDanger, btnSecondary, fieldError } from "@/shared/ui/styles";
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

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        {hasPreview ? (
          <img
            src={value}
            alt=""
            className={
              compact
                ? "size-16 rounded-full border border-line object-cover"
                : "h-24 w-40 rounded-xl border border-line object-cover"
            }
          />
        ) : (
          <div
            className={`grid place-items-center border border-dashed border-field-line bg-canvas text-muted ${
              compact ? "size-16 rounded-full" : "h-24 w-40 rounded-xl"
            }`}
            aria-hidden="true"
          >
            <ImagePlus size={20} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            className={`${btnSecondary} min-h-10 gap-2 px-3 py-1.5 text-xs`}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" />
            {uploading
              ? t("adminWorkshopEditorUploading")
              : hasPreview
                ? t("adminWorkshopEditorReplaceImage")
                : t("adminWorkshopEditorUploadImage")}
          </button>
          {hasPreview && (
            <button
              type="button"
              className={`${btnDanger} min-h-10 gap-1.5 px-3 py-1.5 text-xs`}
              disabled={uploading}
              onClick={() => {
                setLocalError(null);
                onChange("");
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t("adminWorkshopEditorRemoveImage")}
            </button>
          )}
        </div>
      </div>
      {errorMessage && (
        <span id={errorId} className={fieldError} role="alert">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
