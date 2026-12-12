import type { ReactNode } from "react";
import artwork from "@/assets/poster-design.svg";
import { useLocale } from "./useLocale";

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  return (
    <div className="auth-layout mx-auto grid max-w-[1080px] grid-cols-2 items-center gap-[72px] px-8 max-[900px]:gap-8 max-[650px]:max-w-[500px] max-[650px]:grid-cols-1 max-[650px]:gap-0 max-[650px]:px-5">
      <aside className="welcome flex flex-col justify-center gap-[22px] self-stretch py-8 max-[650px]:hidden">
        <div className="art aspect-[8/5] max-w-[400px] shrink-0 overflow-hidden rounded-3xl">
          <img
            className="h-auto w-full"
            src={artwork}
            width="800"
            height="500"
            alt=""
          />
        </div>
        <h2 className="max-w-[360px] text-[clamp(1.7rem,3vw,2.5rem)] max-[900px]:text-[1.8rem]">
          {t("welcomeTitle")}
        </h2>
        <p className="max-w-[360px] text-muted">{t("welcomeText")}</p>
      </aside>
      <section
        className="auth-card min-w-0 rounded-[20px] border border-line bg-surface p-9 max-[900px]:p-7 max-[650px]:p-[26px_24px]"
        aria-labelledby="page-title"
      >
        {children}
      </section>
    </div>
  );
}
