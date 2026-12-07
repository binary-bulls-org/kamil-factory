import { Link } from "react-router-dom";

import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import SessionRow from "@/components/SessionRow";
import { EmptyState, ErrorState, Loading } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";
import { BREW_DRAFT_KEY, loadJSON } from "@/lib/storage";
import { useAsync } from "@/lib/useAsync";

export function greetingKey(hour) {
  if (hour >= 5 && hour < 12) return "home.morning";
  if (hour >= 12 && hour < 18) return "home.afternoon";
  return "home.evening";
}

export default function HomePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(
    () => Promise.all([api.teas.list(), api.sessions.list()]),
    [],
  );
  const draft = loadJSON(BREW_DRAFT_KEY);
  const firstName = (user?.name || "").split(" ")[0];

  let content;
  if (loading) content = <Loading />;
  else if (error) content = <ErrorState error={error} onRetry={reload} />;
  else {
    const [teas, sessions] = data;
    content =
      teas.length === 0 ? (
        <EmptyState
          glyph="棚"
          title={t("home.emptyShelfTitle")}
          action={
            <Link to="/teas/new" className="btn btn--ink">
              {t("home.addTea")}
            </Link>
          }
        >
          {t("home.emptyShelfText")}
        </EmptyState>
      ) : (
        <section className="panel">
          <div className="panel__head">
            <h2>{t("home.recent")}</h2>
            {sessions.length > 0 && (
              <Link to="/sessions" className="link">
                {t("home.allJournal")} →
              </Link>
            )}
          </div>
          {sessions.length === 0 ? (
            <p className="muted">{t("home.noSessions")}</p>
          ) : (
            <ul className="session-list">
              {sessions.slice(0, 5).map((session) => (
                <SessionRow key={session.id} session={session} />
              ))}
            </ul>
          )}
        </section>
      );
  }

  return (
    <div className="home">
      <section className="hero">
        <span className="hero__glyph" aria-hidden="true">
          茶
        </span>
        <p className="hero__greeting">
          {t(greetingKey(new Date().getHours()))}
          {firstName ? `, ${firstName}` : ""}.
        </p>
        <h1 className="hero__title">{t("home.lead")}</h1>
        {draft?.setup?.teaName && (
          <p className="notice">
            {t("home.draft", { tea: draft.setup.teaName })}{" "}
            <Link to="/brew" className="link">
              {t("home.resume")} →
            </Link>
          </p>
        )}
        <div className="hero__actions">
          <Link to="/brew" className="btn btn--seal btn--large">
            {t("home.brew")}
          </Link>
          <Link to="/teas/new" className="btn btn--ghost">
            + {t("home.addTea")}
          </Link>
        </div>
      </section>
      {content}
    </div>
  );
}
