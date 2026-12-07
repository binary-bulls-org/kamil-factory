import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { api } from "@/api/client";
import ConfirmDialog from "@/components/ConfirmDialog";
import KindBadge from "@/components/KindBadge";
import Seal from "@/components/Seal";
import { EmptyState, ErrorState, Loading } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";
import { DIMENSIONS, numeral } from "@/lib/constants";
import { formatDateTime, formatDuration, formatRatio } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

export default function SessionPage() {
  const { t, locale } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const { data: session, error, loading, reload } = useAsync(() => api.sessions.get(id), [id]);

  if (loading && !session) return <Loading />;
  if (error) {
    return error.status === 404 ? (
      <EmptyState glyph="無">{t("session.notFound")}</EmptyState>
    ) : (
      <ErrorState error={error} onRetry={reload} />
    );
  }

  const remove = async () => {
    await api.sessions.remove(session.id);
    navigate("/sessions");
  };

  const params = [
    [t("fields.method"), t(`methods.${session.method}`)],
    [t("fields.vessel"), t(`vessels.${session.vessel}`)],
    [t("fields.leaf_grams"), Number(session.leaf_grams)],
    [t("fields.water_ml"), session.water_ml],
    [t("fields.water_temp_c"), `${session.water_temp_c}°`],
    [t("fields.ratio"), formatRatio(session.leaf_grams, session.water_ml)],
  ];
  if (session.water_note) params.push([t("fields.water_note"), session.water_note]);
  const ratedDimensions = DIMENSIONS.filter((d) => session[d] !== null && session[d] !== undefined);

  return (
    <div className="session-detail">
      <header className="session-detail__head">
        <div>
          <p className="session-detail__date">{formatDateTime(session.brewed_at, locale)}</p>
          <h1>
            <Link to={`/teas/${session.tea}`} className="plain-link">
              {session.tea_detail.name}
            </Link>
          </h1>
          <KindBadge kind={session.tea_detail.kind} />
        </div>
        <Seal value={session.rating} size="lg" />
      </header>

      <div className="session-detail__actions">
        <Link to={`/brew?from=${session.id}`} className="btn btn--seal">
          ↻ {t("session.replay")}
        </Link>
        <Link to={`/sessions/${session.id}/edit`} className="btn btn--ghost">
          {t("common.edit")}
        </Link>
        <button type="button" className="btn btn--ghost btn--danger-text" onClick={() => setConfirming(true)}>
          {t("common.delete")}
        </button>
      </div>

      <div className="session-detail__grid">
        <section className="card">
          <h2 className="card__title">{t("session.parameters")}</h2>
          <dl className="params">
            {params.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card">
          <h2 className="card__title">
            {t("fields.infusions")}
            {session.total_seconds > 0 && <span className="muted"> · {t("brew.totalTime", { time: formatDuration(session.total_seconds) })}</span>}
          </h2>
          {session.infusions.length === 0 ? (
            <p className="muted">{t("session.noInfusions")}</p>
          ) : (
            <ol className="steeps">
              {session.infusions.map((infusion) => (
                <li key={infusion.position}>
                  <span className="steeps__numeral" aria-hidden="true">
                    {numeral(infusion.position)}
                  </span>
                  <span className="visually-hidden">{t("brew.infusion", { n: infusion.position })}: </span>
                  <span className="steeps__time">{formatDuration(infusion.seconds)}</span>
                  {infusion.rating && <Seal value={infusion.rating} size="xs" />}
                  {infusion.note && <span className="steeps__note">{infusion.note}</span>}
                </li>
              ))}
            </ol>
          )}
        </section>

        {(ratedDimensions.length > 0 || session.flavor_tags.length > 0) && (
          <section className="card">
            <h2 className="card__title">{t("fields.profile")}</h2>
            {ratedDimensions.length > 0 && (
              <dl className="profile">
                {ratedDimensions.map((d) => (
                  <div key={d} className="profile__row">
                    <dt>{t(`dimensions.${d}`)}</dt>
                    <dd>
                      <span className="profile__bar" style={{ "--value": session[d] }} />
                      <span className="profile__value">{session[d]}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {session.flavor_tags.length > 0 && (
              <ul className="tags tags--static" aria-label={t("fields.flavor_tags")}>
                {session.flavor_tags.map((tag) => (
                  <li key={tag} className="tag is-on">
                    {t(`tags.${tag}`)}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {session.notes && (
          <section className="card card--notes">
            <h2 className="card__title">{t("fields.notes")}</h2>
            <p className="notes">{session.notes}</p>
          </section>
        )}
      </div>

      <ConfirmDialog open={confirming} message={t("session.deleteConfirm")} onConfirm={remove} onCancel={() => setConfirming(false)} />
    </div>
  );
}
