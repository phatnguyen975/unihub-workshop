import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useLocale } from "./useLocale";
import {
  field as fieldClass,
  fieldError,
  fieldInput,
  fieldLabel,
} from "./styles";

export function Field({
  name,
  label,
  password = false,
  error,
  registration,
  help,
  inputType,
}: {
  name: string;
  label: string;
  password?: boolean;
  error?: string;
  registration: UseFormRegisterReturn;
  help?: string;
  inputType?: "text" | "email";
}) {
  const { t } = useLocale();
  const [visible, setVisible] = useState(false);
  return (
    <div className={fieldClass}>
      <label className={fieldLabel} htmlFor={name}>
        {t(label)}
      </label>
      <div className={password ? "relative" : ""}>
        <input
          id={name}
          className={`${fieldInput} ${password ? "pr-14" : ""}`}
          type={
            password ? (visible ? "text" : "password") : (inputType ?? "email")
          }
          autoComplete={
            name === "email"
              ? "email"
              : name === "name"
                ? "name"
                : name === "password" || name === "currentPassword"
                  ? "current-password"
                  : "new-password"
          }
          maxLength={name === "email" ? 254 : name === "name" ? 200 : 255}
          aria-invalid={!!error}
          aria-describedby={`${name}-error${help ? ` ${name}-help` : ""}`}
          {...registration}
        />
        {password && (
          <button
            type="button"
            className="absolute top-[3px] right-1 grid size-[42px] place-items-center rounded-md border-0 bg-transparent text-muted [&_svg]:size-5 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.6]"
            aria-label={t(visible ? "hidePassword" : "showPassword")}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {help && (
        <p className="mt-[9px] text-[13px] text-muted" id={`${name}-help`}>
          {t(help)}
        </p>
      )}
      <span className={fieldError} id={`${name}-error`}>
        {error ? t(error) : ""}
      </span>
    </div>
  );
}
