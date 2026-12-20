import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api } from "@/api/client";
import PageHeader from "@/components/PageHeader";
import SessionRow from "@/components/SessionRow";
import { EmptyState, ErrorState, Loading } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate, monthKey } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

export function groupByMonth(sessions) {
  const groups = [];
  for (const session of sessions) {
    const key = monthKey(session.brewed_at);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, date: session.brewed_at, sessions: [] };
      groups.push(group);
    }
    group.sessions.push(session);
  }
  return groups;
}

export default function JournalPage() {
  const { t, locale } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const tea = searchParams.get("tea") ?? "";
  const minRating = searchParams.get("min_rating") ?? "";
  const search = searchParams.get("search") ?? "";

  const teasState = useAsync(() => api.teas.list({ archived: "all" }), []);
  const { data: sessions, error, loading, reload } = useAsync(
    () => api.sessions.list({ tea, min_rating: minRating, search }),
    [tea, minRating, search],
  );
  const groups = useMemo(() => groupByMonth(sessions ?? []), [sessions]);

  const setFilter = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace: true });
  };
  const filtered = Boolean(tea || minRating || search);

  return (
    <div>
      <PageHeader
        glyph="記"
        title={t("journal.title")}
        lead={t("journal.lead")}
        actions={
          <Link to="/sessions/new" className="btn btn--ghost">
            + {t("journal.addManual")}
          </Link>
        }
      />
      <div className="toolbar toolbar--selects">
        <input
          type="search"
          className="toolbar__search"
          placeholder={t("journal.search")}
          aria-label={t("journal.search")}
          value={search}
          onChange={(e) => setFilter("search", e.target.value)}
        />
        <select value={tea} onChange={(e) => setFilter("tea", e.target.value)} aria-label={t("fields.tea")}>
          <option value="">{t("journal.allTeas")}</option>
          {(teasState.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <select value={minRating} onChange={(e) => setFilter("min_rating", e.target.value)} aria-label={t("fields.rating")}>
          <option value="">{t("journal.anyRating")}</option>
          {[9, 8, 7, 6, 5].map((n) => (
            <option key={n} value={n}>
              {t("journal.minRating", { value: n })}
            </option>
          ))}
        </select>
      </div>

      {loading && !sessions ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : sessions.length === 0 ? (
        <EmptyState
          glyph={filtered ? "無" : "記"}
          action={
            !filtered && (
              <Link to="/brew" className="btn btn--seal">
                {t("home.brew")}
              </Link>
            )
          }
        >
          {filtered ? t("journal.emptyFiltered") : t("journal.empty")}
        </EmptyState>
      ) : (
        groups.map((group) => (
          <section key={group.key} className="month">
            <h2 className="month__title">{formatDate(group.date, locale, { month: "long", year: "numeric" })}</h2>
            <ul className="session-list">
              {group.sessions.map((session) => (
                <SessionRow key={session.id} session={session} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
