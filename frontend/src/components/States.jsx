import { useI18n } from "@/i18n/I18nProvider";

export function Loading() {
  const { t } = useI18n();
  return (
    <div className="state state--loading" role="status">
      <span className="steam" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>{t("common.loading")}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const { t } = useI18n();
  return (
    <div className="state state--error" role="alert">
      <p>{error?.status === 404 ? error.message : t("common.error")}</p>
      {onRetry && (
        <button type="button" className="btn btn--ghost" onClick={onRetry}>
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ glyph = "空", title, children, action }) {
  return (
    <div className="empty">
      <span className="empty__glyph" aria-hidden="true">
        {glyph}
      </span>
      {title && <h3 className="empty__title">{title}</h3>}
      {children && <p className="empty__text">{children}</p>}
      {action}
    </div>
  );
}
