import { useEffect, useRef, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { statusPanel } from "@/shared/ui/styles";

export function StatusPage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  const { t } = useLocale();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [title]);
  return (
    <section className={statusPanel}>
      <div className="status-symbol grid size-16 place-items-center rounded-[18px] bg-tint text-brand [&_svg]:size-7 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.6]">
        <LockKeyhole />
      </div>
      <h1 id="page-title" ref={heading} tabIndex={-1} className="mt-5 mb-3.5">
        {t(title)}
      </h1>
      <p className="text-muted">{t(text)}</p>
      <div className="mt-7 flex flex-wrap gap-3">{children}</div>
    </section>
  );
}
