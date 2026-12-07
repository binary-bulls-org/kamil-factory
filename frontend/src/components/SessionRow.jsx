import { Link } from "react-router-dom";

import { useI18n } from "@/i18n/I18nProvider";
import { formatDate, formatRatio } from "@/lib/format";

import { KindGlyph } from "./KindBadge";
import Seal from "./Seal";

/** One line of the journal: when, what, how, and the stamp. */
export default function SessionRow({ session, showTea = true }) {
  const { t, locale } = useI18n();
  const tea = session.tea_detail;
  const date = new Date(session.brewed_at);
  return (
    <li className="session-row">
      <Link to={`/sessions/${session.id}`} className="session-row__main">
        <span className="session-row__date">
          <span className="session-row__day">{date.getDate()}</span>
          <span className="session-row__month">{formatDate(session.brewed_at, locale, { month: "short" })}</span>
        </span>
        <span className="session-row__body">
          {showTea && (
            <span className="session-row__tea">
              <KindGlyph kind={tea.kind} /> {tea.name}
            </span>
          )}
          <span className="session-row__meta">
            {t(`methods.${session.method}`)} · {session.water_temp_c}°C · {Number(session.leaf_grams)} g / {session.water_ml} ml ·{" "}
            {formatRatio(session.leaf_grams, session.water_ml)}
            {session.infusions.length > 0 && <> · {t("plural.infusions", { count: session.infusions.length })}</>}
          </span>
        </span>
        <Seal value={session.rating} size="sm" />
      </Link>
      <Link
        to={`/brew?from=${session.id}`}
        className="session-row__replay"
        aria-label={`${t("session.replay")}: ${tea.name}`}
        title={t("session.replay")}
      >
        <span aria-hidden="true">↻</span>
        <span className="session-row__replay-text">{t("session.replayShort")}</span>
      </Link>
    </li>
  );
}
