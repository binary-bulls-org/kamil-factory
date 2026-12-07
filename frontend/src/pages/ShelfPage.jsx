import { useState } from "react";
import { Link } from "react-router-dom";

import { api } from "@/api/client";
import { KindGlyph } from "@/components/KindBadge";
import PageHeader from "@/components/PageHeader";
import Seal from "@/components/Seal";
import { EmptyState, ErrorState, Loading } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";
import { TEA_KINDS } from "@/lib/constants";
import { useAsync } from "@/lib/useAsync";

function TeaCard({ tea }) {
  const { t } = useI18n();
  const details = [tea.origin, tea.vendor, tea.harvest_year].filter(Boolean).join(" · ");
  const average = tea.average_rating === null ? null : Math.round(tea.average_rating * 10) / 10;
  return (
    <li>
      <Link to={`/teas/${tea.id}`} className={`tea-card tea-card--${tea.kind} ${tea.archived ? "is-archived" : ""}`}>
        <KindGlyph kind={tea.kind} className="tea-card__glyph" />
        <span className="tea-card__body">
          <span className="tea-card__kind">
            {t(`kinds.${tea.kind}`)}
            {tea.archived && <> · {t("shelf.archived")}</>}
          </span>
          <span className="tea-card__name">{tea.name}</span>
          {details && <span className="tea-card__details">{details}</span>}
          <span className="tea-card__count">
            {tea.session_count ? t("plural.sessions", { count: tea.session_count }) : t("shelf.neverBrewed")}
          </span>
        </span>
        {average !== null && <Seal value={average} size="sm" className="tea-card__seal" />}
      </Link>
    </li>
  );
}

export default function ShelfPage() {
  const { t } = useI18n();
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const { data: teas, error, loading, reload } = useAsync(
    () => api.teas.list({ kind, search, archived: archived ? "true" : "false" }),
    [kind, search, archived],
  );
  const filtered = Boolean(kind || search || archived);

  return (
    <div>
      <PageHeader
        glyph="棚"
        title={t("shelf.title")}
        lead={t("shelf.lead")}
        actions={
          <Link to="/teas/new" className="btn btn--ink">
            + {t("shelf.add")}
          </Link>
        }
      />
      <div className="toolbar">
        <div className="toolbar__row">
          <input
            type="search"
            className="toolbar__search"
            placeholder={t("shelf.search")}
            aria-label={t("shelf.search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            className={`chip chip--archive ${archived ? "is-on" : ""}`}
            aria-pressed={archived}
            onClick={() => setArchived(!archived)}
          >
            {t("shelf.showArchived")}
          </button>
        </div>
        <div className="chips" role="group" aria-label={t("fields.kind")}>
          <button type="button" className={`chip ${kind === "" ? "is-on" : ""}`} aria-pressed={kind === ""} onClick={() => setKind("")}>
            {t("shelf.all")}
          </button>
          {TEA_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className={`chip ${kind === k ? "is-on" : ""}`}
              aria-pressed={kind === k}
              onClick={() => setKind(kind === k ? "" : k)}
            >
              <KindGlyph kind={k} /> {t(`kinds.${k}`)}
            </button>
          ))}
        </div>
      </div>

      {loading && !teas ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : teas.length === 0 ? (
        <EmptyState
          glyph={filtered ? "無" : "棚"}
          action={
            !filtered && (
              <Link to="/teas/new" className="btn btn--ink">
                + {t("shelf.add")}
              </Link>
            )
          }
        >
          {filtered ? t("shelf.emptyFiltered") : t("shelf.empty")}
        </EmptyState>
      ) : (
        <ul className="tea-grid">
          {teas.map((tea) => (
            <TeaCard key={tea.id} tea={tea} />
          ))}
        </ul>
      )}
    </div>
  );
}
