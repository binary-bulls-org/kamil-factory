import { useState } from "react";

import { api } from "@/api/client";
import Field from "@/components/Field";
import { useI18n } from "@/i18n/I18nProvider";
import { defaultExportName, ensureCsvName, saveBlob } from "@/lib/exportFile";

export default function ExportPanel({ teas }) {
  const { t } = useI18n();
  const [name, setName] = useState(() => defaultExportName());
  const [tea, setTea] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      const blob = await api.sessions.exportCsv({ tea });
      await saveBlob(blob, ensureCsvName(name));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel export-panel">
      <div className="panel__head">
        <h2>{t("export.title")}</h2>
      </div>
      <form className="export-panel__form" onSubmit={submit}>
        <Field label={t("export.fileName")} hint={t("export.fileNameHint")}>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("export.tea")}>
          <select value={tea} onChange={(e) => setTea(e.target.value)}>
            <option value="">{t("journal.allTeas")}</option>
            {teas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <button type="submit" className="btn btn--ghost" disabled={busy}>
          {busy ? t("export.exporting") : t("export.button")}
        </button>
      </form>
      {failed && (
        <p className="field__error" role="alert">
          {t("export.error")}
        </p>
      )}
    </section>
  );
}
