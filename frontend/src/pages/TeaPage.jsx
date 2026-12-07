import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { api } from "@/api/client";
import ConfirmDialog from "@/components/ConfirmDialog";
import KindBadge, { KindGlyph } from "@/components/KindBadge";
import Seal from "@/components/Seal";
import SessionRow from "@/components/SessionRow";
import { EmptyState, ErrorState, Loading } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

export default function TeaPage() {
  const { t, locale } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const { data, error, loading, reload, setData } = useAsync(
    () => Promise.all([api.teas.get(id), api.sessions.list({ tea: id })]),
    [id],
  );

  if (loading && !data) return <Loading />;
  if (error) {
    return error.status === 404 ? <EmptyState glyph="無">{t("tea.notFound")}</EmptyState> : <ErrorState error={error} onRetry={reload} />;
  }

  const [tea, sessions] = data;
  const average = tea.average_rating === null ? null : Math.round(tea.average_rating * 10) / 10;
  const details = [tea.origin, tea.vendor, tea.harvest_year].filter(Boolean).join(" · ");

  const toggleArchive = async () => {
    const updated = await api.teas.update(tea.id, { archived: !tea.archived });
    setData([{ ...tea, ...updated }, sessions]);
  };

  const remove = async () => {
    await api.teas.remove(tea.id);
    navigate("/teas");
  };

  return (
    <div>
      <section className={`tea-hero tea-hero--${tea.kind}`}>
        <KindGlyph kind={tea.kind} className="tea-hero__glyph" />
        <div className="tea-hero__text">
          <KindBadge kind={tea.kind} />
          <h1>{tea.name}</h1>
          {details && <p className="tea-hero__details">{details}</p>}
          {tea.archived && <p className="muted">{t("shelf.archived")}</p>}
          {tea.notes && <p className="tea-hero__notes">{tea.notes}</p>}
        </div>
        <div className="tea-hero__actions">
          {!tea.archived && (
            <Link to={`/brew?tea=${tea.id}`} className="btn btn--seal">
              {t("tea.brew")}
            </Link>
          )}
          <Link to={`/teas/${tea.id}/edit`} className="btn btn--ghost">
            {t("common.edit")}
          </Link>
          <button type="button" className="btn btn--ghost" onClick={toggleArchive}>
            {tea.archived ? t("tea.unarchive") : t("tea.archive")}
          </button>
          <button type="button" className="btn btn--ghost btn--danger-text" onClick={() => setConfirming(true)}>
            {t("common.delete")}
          </button>
        </div>
      </section>

      <dl className="stats">
        <div>
          <dt>{t("tea.average")}</dt>
          <dd>
            <Seal value={average} size="sm" />
          </dd>
        </div>
        <div>
          <dt>{t("tea.sessions")}</dt>
          <dd className="stats__number">{tea.session_count}</dd>
        </div>
        <div>
          <dt>{t("tea.lastBrewed")}</dt>
          <dd>{tea.last_brewed_at ? formatDate(tea.last_brewed_at, locale) : t("common.none")}</dd>
        </div>
      </dl>

      <section className="panel">
        <div className="panel__head">
          <h2>{t("tea.history")}</h2>
        </div>
        {sessions.length === 0 ? (
          <p className="muted">{t("tea.noHistory")}</p>
        ) : (
          <ul className="session-list">
            {sessions.map((session) => (
              <SessionRow key={session.id} session={session} showTea={false} />
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirming}
        message={t("tea.deleteConfirm", { count: tea.session_count })}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
