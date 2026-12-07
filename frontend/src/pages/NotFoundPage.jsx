import { Link } from "react-router-dom";

import { EmptyState } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";

export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <EmptyState
      glyph="無"
      title={t("notFound.title")}
      action={
        <Link to="/" className="btn btn--ink">
          {t("notFound.home")}
        </Link>
      }
    >
      {t("notFound.text")}
    </EmptyState>
  );
}
