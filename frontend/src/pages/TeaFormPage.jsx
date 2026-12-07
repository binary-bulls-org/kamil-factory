import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { api } from "@/api/client";
import Field from "@/components/Field";
import { KindGlyph } from "@/components/KindBadge";
import PageHeader from "@/components/PageHeader";
import { ErrorState, Loading } from "@/components/States";
import { useI18n } from "@/i18n/I18nProvider";
import { TEA_KINDS } from "@/lib/constants";

const EMPTY = { name: "", kind: "green", origin: "", vendor: "", harvest_year: "", notes: "" };

export function teaPayload(form) {
  return {
    name: form.name.trim(),
    kind: form.kind,
    origin: form.origin.trim(),
    vendor: form.vendor.trim(),
    harvest_year: form.harvest_year === "" || form.harvest_year === null ? null : Number(form.harvest_year),
    notes: form.notes,
  };
}

export default function TeaFormPage() {
  const { t } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const [form, setForm] = useState(EMPTY);
  const [loadState, setLoadState] = useState({ loading: editing, error: null });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;
    api.teas
      .get(id)
      .then((tea) => {
        setForm({ ...EMPTY, ...tea, harvest_year: tea.harvest_year ?? "" });
        setLoadState({ loading: false, error: null });
      })
      .catch((error) => setLoadState({ loading: false, error }));
  }, [editing, id]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setErrors({ name: t("common.required") });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const saved = editing ? await api.teas.update(id, teaPayload(form)) : await api.teas.create(teaPayload(form));
      navigate(`/teas/${saved.id}`);
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      if (!Object.keys(error.fieldErrors ?? {}).length) setErrors({ form: error.message });
      setSaving(false);
    }
  };

  if (loadState.loading) return <Loading />;
  if (loadState.error) return <ErrorState error={loadState.error} />;

  return (
    <div className="narrow">
      <PageHeader glyph="茶" title={editing ? t("tea.editTitle") : t("tea.newTitle")} />
      <form className="card form" onSubmit={submit} noValidate>
        <Field label={t("fields.name")} error={errors.name}>
          <input type="text" required maxLength={120} value={form.name} onChange={set("name")} autoFocus />
        </Field>
        <div className="field">
          <span className="field__label" id="kind-label">
            {t("fields.kind")}
          </span>
          <div className="kind-picker" role="radiogroup" aria-labelledby="kind-label">
            {TEA_KINDS.map((kind) => (
              <label key={kind} className={`kind-picker__option ${form.kind === kind ? "is-selected" : ""}`}>
                <input
                  type="radio"
                  name="kind"
                  value={kind}
                  checked={form.kind === kind}
                  onChange={() => setForm((f) => ({ ...f, kind }))}
                />
                <KindGlyph kind={kind} />
                <span>{t(`kinds.${kind}`)}</span>
              </label>
            ))}
          </div>
          {errors.kind && <p className="field__error">{errors.kind}</p>}
        </div>
        <div className="form__row">
          <Field label={t("fields.origin")} optional={t("common.optional")} error={errors.origin}>
            <input type="text" maxLength={120} value={form.origin} onChange={set("origin")} placeholder={t("fields.origin_placeholder")} />
          </Field>
          <Field label={t("fields.harvest_year")} optional={t("common.optional")} error={errors.harvest_year}>
            <input type="number" min={1900} max={2100} inputMode="numeric" value={form.harvest_year} onChange={set("harvest_year")} />
          </Field>
        </div>
        <Field label={t("fields.vendor")} optional={t("common.optional")} error={errors.vendor}>
          <input type="text" maxLength={120} value={form.vendor} onChange={set("vendor")} />
        </Field>
        <Field label={t("fields.notes")} optional={t("common.optional")} error={errors.notes}>
          <textarea rows={4} value={form.notes} onChange={set("notes")} placeholder={t("fields.tea_notes_placeholder")} />
        </Field>
        {errors.form && (
          <p className="field__error" role="alert">
            {errors.form}
          </p>
        )}
        <div className="form__actions">
          <button type="button" className="btn btn--ghost" onClick={() => navigate(-1)}>
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn btn--ink" disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </button>
        </div>
      </form>
    </div>
  );
}
