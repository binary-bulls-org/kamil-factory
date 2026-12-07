import { useEffect, useRef } from "react";

import { useI18n } from "@/i18n/I18nProvider";

export default function ConfirmDialog({ open, message, confirmLabel, onConfirm, onCancel, busy = false }) {
  const { t } = useI18n();
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    cancelRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="dialog__title">
          {t("common.confirmTitle")}
        </h2>
        <p id="confirm-message">{message}</p>
        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel} ref={cancelRef}>
            {t("common.cancel")}
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={busy}>
            {confirmLabel ?? t("common.confirmDelete")}
          </button>
        </div>
      </div>
    </div>
  );
}
