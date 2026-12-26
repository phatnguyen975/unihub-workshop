import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import {
  CalendarDays,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useAccess } from "@/features/identity";
import { NotificationBell } from "@/features/notifications";
import { useLocale } from "@/shared/ui/useLocale";
import { CloseButton } from "@/shared/ui/CloseButton";
import logo from "@/assets/unihub-logo.svg";
import darkLogo from "@/assets/unihub-logo-dark.svg";
import { btn, dialog as dialogClass } from "@/shared/ui/styles";
import { Avatar } from "@/shared/ui/Avatar";
import { organizationDisplayName } from "./organizationDisplayName";

const iconButton =
  "icon-button grid size-8 shrink-0 place-items-center rounded-[10px] border border-line bg-surface text-[13px] font-[650] [&_svg]:size-[19px] [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.7] min-[651px]:size-11";
const popupItem =
  "block min-h-11 w-full whitespace-nowrap rounded-md border-0 px-3 py-2.5 text-left text-ink hover:bg-tint hover:no-underline";
const accountItem =
  "flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-normal text-ink hover:bg-tint hover:no-underline [&_svg]:shrink-0";

export function Shell({ children }: PropsWithChildren) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t, locale, setLocale } = useLocale();
  const { state, controller } = useAccess();
  const identity = state.kind === "authenticated" ? state.identity : null;
  const workspace =
    identity?.role === "ORGANIZER" &&
    !!identity.organization &&
    (pathname === "/organizer/workshops" ||
      pathname.startsWith("/organizer/workshops/") ||
      pathname === "/organizer/members" ||
      pathname.startsWith("/organizer/members/") ||
      pathname === "/organizer/ingestion-reports");
  const locked = !["anonymous", "authenticated", "temporary"].includes(
    state.kind,
  );
  const [dark, setDark] = useState(false);
  const [language, setLanguage] = useState(false);
  const [account, setAccount] = useState(false);
  const [help, setHelp] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const navigationDialog = useRef<HTMLDialogElement>(null);
  const accountRoot = useRef<HTMLDivElement>(null);
  const languageRoot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!accountRoot.current?.contains(event.target as Node))
        setAccount(false);
      if (!languageRoot.current?.contains(event.target as Node))
        setLanguage(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  const closeNavigation = () => navigationDialog.current?.close();
  const workshopNavigation = (
    <nav
      className="workspace-navigation flex flex-col gap-1.5"
      aria-label={t("management")}
    >
      <NavLink
        className={({ isActive }) =>
          `flex min-h-11 items-center gap-2.5 rounded-lg p-3 text-sm font-semibold no-underline hover:no-underline ${
            isActive
              ? "bg-tint text-ink"
              : "text-muted hover:bg-tint/60 hover:text-ink"
          }`
        }
        to="/organizer/workshops"
        onClick={closeNavigation}
      >
        <CalendarDays size={18} aria-hidden="true" />
        {t("workshops")}
      </NavLink>
      <NavLink
        className={({ isActive }) =>
          `flex min-h-11 items-center gap-2.5 rounded-lg p-3 text-sm font-semibold no-underline hover:no-underline ${
            isActive
              ? "bg-tint text-ink"
              : "text-muted hover:bg-tint/60 hover:text-ink"
          }`
        }
        to="/organizer/members"
        onClick={closeNavigation}
      >
        <Users size={18} aria-hidden="true" />
        {t("members")}
      </NavLink>
      <NavLink
        className={({ isActive }) =>
          `flex min-h-11 items-center gap-2.5 rounded-lg p-3 text-sm font-semibold no-underline hover:no-underline ${
            isActive
              ? "bg-tint text-ink"
              : "text-muted hover:bg-tint/60 hover:text-ink"
          }`
        }
        to="/organizer/ingestion-reports"
        onClick={closeNavigation}
      >
        <FileWarning size={18} aria-hidden="true" />
        {t("ingestionReports")}
      </NavLink>
    </nav>
  );
  const signOut = async () => {
    setAccount(false);
    await controller.logout();
    if (controller.getSnapshot().kind === "anonymous")
      navigate("/", { replace: true });
  };

  return (
    <>
      <a
        className="skip fixed top-[-70px] left-4 z-20 bg-surface p-3 focus:top-2"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        {t("skip")}
      </a>
      <header
        className="sticky top-0 z-[5] border-b border-line bg-surface"
        onClickCapture={(event) => {
          if ((event.target as Element).closest("a"))
            controller.forgetTemporary();
        }}
      >
        <div
          className={`header-inner mx-auto flex min-h-20 max-w-[1280px] flex-wrap items-center px-2 py-3.5 min-[651px]:flex-nowrap min-[651px]:gap-6 min-[651px]:px-8 min-[651px]:py-4 min-[901px]:gap-9 ${
            workspace ? "has-workspace-menu gap-1" : "gap-3.5"
          }`}
        >
          {workspace && (
            <button
              type="button"
              className={`${iconButton} workspace-toggle min-[651px]:hidden`}
              aria-label={t("openNavigation")}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="workspace-menu"
              onClick={() => {
                navigationDialog.current?.showModal();
                setMenuOpen(true);
              }}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          )}
          <Link className="brand shrink-0" to="/" aria-label="UniHub home">
            <img
              src={dark ? darkLogo : logo}
              width="156"
              height="41"
              alt="UniHub"
              className="h-auto w-[120px] min-[651px]:h-[41px] min-[651px]:w-[156px]"
            />
          </Link>
          <nav
            className={`product-nav order-3 w-full items-center gap-7 min-[651px]:order-0 min-[651px]:w-auto min-[651px]:gap-[18px] min-[901px]:gap-7 ${
              workspace ? "hidden min-[651px]:flex" : "flex"
            }`}
            aria-label={t("home")}
          >
            <NavLink
              to="/workshops"
              className={({ isActive }) =>
                `relative py-2 text-sm font-semibold ${
                  isActive
                    ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand after:content-['']"
                    : "text-muted"
                }`
              }
            >
              {t("discover")}
            </NavLink>
            {identity?.role === "STUDENT" && (
              <NavLink
                to="/tickets"
                className={({ isActive }) =>
                  `relative py-2 text-sm font-semibold ${
                    isActive
                      ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand after:content-['']"
                      : "text-muted"
                  }`
                }
              >
                {t("myTickets")}
              </NavLink>
            )}
            {identity?.role === "STAFF" && (
              <NavLink
                to="/staff/workshops"
                className={({ isActive }) =>
                  `relative py-2 text-sm font-semibold ${
                    isActive
                      ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand after:content-['']"
                      : "text-muted"
                  }`
                }
              >
                {t("staffWorkshopsNav")}
              </NavLink>
            )}
          </nav>
          <div className="header-actions ml-auto flex items-center gap-1 min-[651px]:gap-2.5">
            <button
              className={iconButton}
              aria-label={t("theme")}
              aria-pressed={dark}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </button>
            <div
              className="locale-control relative"
              ref={languageRoot}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setLanguage(false);
                  languageRoot.current?.querySelector("button")?.focus();
                }
              }}
            >
              <button
                className={`${iconButton} locale-trigger`}
                aria-label={t("language")}
                aria-expanded={language}
                aria-controls="locale-options"
                onClick={() => setLanguage(!language)}
              >
                {locale === "en" ? "EN" : "VN"}
              </button>
              {language && (
                <div
                  className="popup locale-options absolute right-0 top-[calc(100%+8px)] z-[8] min-w-[172px] rounded-xl border border-line bg-surface p-1.5 shadow-[0_8px_24px_#16214212]"
                  id="locale-options"
                >
                  {(["en", "vi"] as const).map((value) => (
                    <button
                      key={value}
                      aria-pressed={value === locale}
                      className={`${popupItem} font-normal ${
                        value === locale ? "bg-tint" : ""
                      }`}
                      onClick={() => {
                        setLocale(value);
                        setLanguage(false);
                        languageRoot.current?.querySelector("button")?.focus();
                      }}
                    >
                      {t(value)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {identity && (
              <NotificationBell
                role={identity.role}
                buttonClassName={iconButton}
              />
            )}
            {identity ? (
              <div
                className="account-control relative"
                ref={accountRoot}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setAccount(false);
                    accountRoot.current?.querySelector("button")?.focus();
                  }
                }}
              >
                <button
                  className="avatar size-8 min-[651px]:size-11 overflow-hidden rounded-full border-0 bg-tint text-[13px] font-bold text-brand"
                  aria-label={t("account")}
                  aria-expanded={account}
                  aria-controls="account-options"
                  onClick={() => setAccount(!account)}
                >
                  <Avatar
                    name={identity.name}
                    avatarUrl={identity.avatarUrl}
                    className="size-full"
                  />
                </button>
                {account && (
                  <div
                    className="popup account-options absolute right-0 top-[calc(100%+8px)] z-[8] w-[220px] min-w-[200px] rounded-xl border border-line bg-surface p-1.5 shadow-[0_8px_24px_#16214212]"
                    id="account-options"
                  >
                    <div className="identity min-w-0 border-b border-line p-3 text-[13px]">
                      <strong
                        className="account-name block truncate text-[17px] leading-[1.4] font-[650]"
                        title={identity.name}
                      >
                        {identity.name}
                      </strong>
                      <span
                        className="account-email mt-1 block truncate text-[13px] text-muted"
                        title={identity.email}
                      >
                        {identity.email}
                      </span>
                    </div>
                    {identity.role === "ORGANIZER" && identity.organization && (
                      <Link
                        className={accountItem}
                        to="/organizer/workshops"
                        onClick={() => setAccount(false)}
                      >
                        <LayoutDashboard size={18} aria-hidden="true" />
                        {t("management")}
                      </Link>
                    )}
                    {identity.role === "STAFF" && (
                      <Link
                        className={accountItem}
                        to="/staff/workshops"
                        onClick={() => setAccount(false)}
                      >
                        <CalendarDays size={18} aria-hidden="true" />
                        {t("staffWorkshops")}
                      </Link>
                    )}
                    {identity.role === "STUDENT" && (
                      <Link
                        className={accountItem}
                        to="/payments"
                        onClick={() => setAccount(false)}
                      >
                        <ReceiptText size={18} aria-hidden="true" />
                        {t("paymentHistoryTitle")}
                      </Link>
                    )}
                    <Link
                      className={accountItem}
                      to="/account/settings"
                      onClick={() => setAccount(false)}
                    >
                      <Settings size={18} aria-hidden="true" />
                      {t("settingsNavLabel")}
                    </Link>
                    <button
                      className={accountItem}
                      onClick={() => void signOut()}
                    >
                      <LogOut size={18} aria-hidden="true" />
                      {t("signOut")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              !locked && (
                <Link
                  className={`${btn} h-8 min-h-8 px-2.5 py-0 text-[13px] min-[651px]:h-11 min-[651px]:min-h-11 min-[651px]:px-4 min-[651px]:py-0 min-[651px]:text-sm`}
                  to="/login"
                >
                  {t("signIn")}
                </Link>
              )
            )}
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className={
          workspace
            ? "workspace-main flex"
            : "public-main mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center justify-center [&>.auth-layout]:my-8 [&>.auth-layout]:w-full [&>.home]:my-8 [&>.home]:w-full [&>.status-panel]:my-8 [&>.status-panel]:w-[min(560px,calc(100%-40px))] [&>.boundary]:my-8 [&>.boundary]:w-[min(1080px,100%)] [&>.boundary]:flex-1"
        }
      >
        {workspace ? (
          <div className="organizer-layout mx-auto my-6 grid w-full max-w-[1280px] flex-1 grid-cols-1 gap-6 px-5 min-[651px]:grid-cols-[220px_1fr] min-[651px]:px-8">
            <aside className="sidebar self-start rounded-2xl border border-line bg-surface p-5 max-[650px]:hidden">
              <p
                className="organization mb-6 hidden text-[15px] font-bold wrap-anywhere text-ink min-[651px]:block"
                title={organizationDisplayName(identity.organization)}
              >
                {organizationDisplayName(identity.organization)}
              </p>
              {workshopNavigation}
            </aside>
            <div className="workspace-content min-w-0 [&_.boundary]:m-0 [&_.boundary]:w-full [&_.boundary]:p-0">
              {children}
            </div>
          </div>
        ) : (
          children
        )}
      </main>
      <footer className="mt-auto border-t border-line bg-surface">
        <div className="footer-inner mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-6 gap-y-2 px-8 py-2.5 text-sm text-muted max-[650px]:gap-x-5 max-[650px]:gap-y-1 max-[650px]:px-5">
          <p className="m-0">{t("footer")}</p>
          <nav
            className="ml-auto flex flex-wrap gap-5 max-[650px]:ml-0 max-[650px]:w-full"
            aria-label={t("gettingStarted")}
          >
            {["about", "gettingStarted", "accessibility"].map((key) => (
              <button
                className="min-h-11 border-0 bg-transparent py-1.5 text-brand"
                key={key}
                onClick={() => {
                  setHelp(key);
                  helpDialog.current?.showModal();
                }}
              >
                {t(key)}
              </button>
            ))}
          </nav>
          <span className="text-xs">&copy; UniHub</span>
        </div>
      </footer>
      <dialog
        className={dialogClass}
        ref={helpDialog}
        aria-labelledby="help-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) helpDialog.current?.close();
        }}
      >
        <CloseButton onClick={() => helpDialog.current?.close()} />
        <h2 id="help-title">{t(help)}</h2>
        <p>{t(help + "Text")}</p>
      </dialog>
      {workspace && (
        <dialog
          id="workspace-menu"
          className={`${dialogClass} navigation-dialog max-w-[400px] max-[650px]:px-6 max-[650px]:py-7`}
          ref={navigationDialog}
          aria-labelledby="navigation-title"
          onClose={() => setMenuOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeNavigation();
          }}
        >
          <div>
            <CloseButton onClick={closeNavigation} />
            <h2 id="navigation-title">{t("management")}</h2>
            <p className="organization mt-4 mb-6 text-[15px] font-bold wrap-anywhere text-ink">
              {organizationDisplayName(identity.organization)}
            </p>
            {workshopNavigation}
          </div>
        </dialog>
      )}
    </>
  );
}
