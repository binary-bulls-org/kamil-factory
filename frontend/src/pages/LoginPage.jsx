import { useState } from "react";

import { useAuth } from "@/auth/AuthProvider";
import GoogleButton from "@/auth/GoogleButton";
import Field from "@/components/Field";
import { LanguageSwitch, ThemeToggle } from "@/components/Layout";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/lib/theme";

function DevLogin() {
  const { t } = useI18n();
  const { signInDev } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signInDev(email, name);
    } catch (err) {
      setError(err.fieldErrors?.email ?? err.message);
      setBusy(false);
    }
  };

  return (
    <form className="dev-login" onSubmit={submit}>
      <h2 className="dev-login__title">{t("login.devTitle")}</h2>
      <p className="muted">{t("login.devHint")}</p>
      <Field label={t("login.email")} error={error}>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </Field>
      <Field label={t("login.name")} optional={t("common.optional")}>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
      </Field>
      <button type="submit" className="btn btn--ink" disabled={busy}>
        {t("login.enter")}
      </button>
    </form>
  );
}

export default function LoginPage() {
  const { t, language } = useI18n();
  const { config, signInWithGoogle } = useAuth();
  const [theme] = useTheme();
  const [error, setError] = useState(null);

  const onCredential = async (credential) => {
    setError(null);
    try {
      await signInWithGoogle(credential);
    } catch {
      setError(t("login.googleFailed"));
    }
  };

  const googleId = config?.google_client_id;
  const features = ["brew", "rate", "replay"];
  const glyphs = { brew: "淹", rate: "印", replay: "巡" };

  return (
    <div className="login">
      <div className="login__tools">
        <LanguageSwitch />
        <ThemeToggle />
      </div>
      <section className="login__card">
        <div className="login__seal" aria-hidden="true">
          茶
        </div>
        <h1 className="login__title">{t("app.name")}</h1>
        <p className="login__tagline">{t("app.tagline")}</p>
        <div className="divider" aria-hidden="true">
          <span>◆</span>
        </div>
        <p className="login__lead">{t("login.lead")}</p>

        <div className="login__actions">
          {googleId ? (
            <>
              <p className="muted">{t("login.google")}</p>
              <GoogleButton
                clientId={googleId}
                locale={language}
                theme={theme === "dark" ? "filled_black" : "outline"}
                onCredential={onCredential}
                onError={() => setError(t("login.googleFailed"))}
              />
            </>
          ) : (
            !config?.dev_login_enabled && <p className="notice">{t("login.notConfigured")}</p>
          )}
          {error && (
            <p className="field__error" role="alert">
              {error}
            </p>
          )}
          {config?.dev_login_enabled && <DevLogin />}
        </div>

        <ul className="login__features">
          {features.map((key) => (
            <li key={key}>
              <span className="login__feature-glyph" aria-hidden="true">
                {glyphs[key]}
              </span>
              <strong>{t(`login.features.${key}Title`)}</strong>
              <span>{t(`login.features.${key}Text`)}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className="login__motto">{t("app.motto")}</p>
    </div>
  );
}
