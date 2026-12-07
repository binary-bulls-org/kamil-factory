import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import { LANGUAGES, useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/lib/theme";

export function LanguageSwitch() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label={t("header.language")}>
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          className={code === language ? "is-active" : ""}
          aria-pressed={code === language}
          onClick={() => setLanguage(code)}
          lang={code}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle() {
  const { t } = useI18n();
  const [theme, toggle] = useTheme();
  const label = theme === "dark" ? t("header.themeLight") : t("header.themeDark");
  return (
    <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={label}>
      <span aria-hidden="true">{theme === "dark" ? "陽" : "月"}</span>
    </button>
  );
}

export function Brand() {
  const { t } = useI18n();
  return (
    <span className="brand">
      <span className="brand__seal" aria-hidden="true">
        茶
      </span>
      <span className="brand__name">{t("app.name")}</span>
    </span>
  );
}

export default function Layout() {
  const { t } = useI18n();
  const { user, config, signOut } = useAuth();
  const noLogin = Boolean(config?.no_login);
  const links = [
    { to: "/", label: t("nav.home"), end: true },
    { to: "/brew", label: t("nav.brew") },
    { to: "/teas", label: t("nav.shelf") },
    { to: "/sessions", label: t("nav.journal") },
  ];

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <NavLink to="/" className="topbar__brand" aria-label={t("app.name")}>
            <Brand />
          </NavLink>
          <nav className="topbar__nav" aria-label={t("nav.main")}>
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className="topbar__link">
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="topbar__tools">
            <LanguageSwitch />
            <ThemeToggle />
            {noLogin && (
              <span className="dev-badge" title={t("header.devModeHint")}>
                {t("header.devMode")}
              </span>
            )}
            {user && !noLogin && (
              <div className="user-chip" title={user.email}>
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <span className="user-chip__initial" aria-hidden="true">
                    {(user.name || user.email).charAt(0).toUpperCase()}
                  </span>
                )}
                <button type="button" className="link-btn" onClick={signOut}>
                  {t("header.signOut")}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="page" id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <span>{t("app.motto")}</span>
      </footer>
    </div>
  );
}
