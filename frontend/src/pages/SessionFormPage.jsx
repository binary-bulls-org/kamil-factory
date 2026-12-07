import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { api } from "@/api/client";
import BrewParams from "@/components/BrewParams";
import Field from "@/components/Field";
import InfusionEditor from "@/components/InfusionEditor";
import PageHeader from "@/components/PageHeader";
import { ErrorState, Loading } from "@/components/States";
import TastingFields from "@/components/TastingFields";
import { useI18n } from "@/i18n/I18nProvider";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { presetFor } from "@/lib/presets";
import { EMPTY_TASTING, sessionPayload, splitSession, validateParams } from "@/lib/session";

const PRESET_FIELDS = ["vessel", "leaf_grams", "water_ml", "water_temp_c"];

function withPreset(params, kind) {
  const preset = presetFor(kind ?? "other", params.method);
  return { ...params, ...Object.fromEntries(PRESET_FIELDS.map((f) => [f, preset[f]])) };
}

function defaultParams(tea) {
  return withPreset({ tea: tea?.id ?? null, method: "gongfu", water_note: "" }, tea?.kind);
}

/** Manual entry and editing of a journal entry (no timer). */
export default function SessionFormPage() {
  const { t } = useI18n();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editing = Boolean(id);

  const [teas, setTeas] = useState([]);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  // New entries follow the presets until the user types their own numbers.
  const [customized, setCustomized] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const teaList = await api.teas.list({ archived: "all" });
        setTeas(teaList);
        if (editing) {
          const session = await api.sessions.get(id);
          setForm({ ...splitSession(session), brewedAt: toLocalInput(session.brewed_at) });
        } else {
          const preselected = teaList.find((tea) => String(tea.id) === searchParams.get("tea"));
          setForm({
            params: defaultParams(preselected),
            tasting: { ...EMPTY_TASTING },
            infusions: [],
            brewedAt: toLocalInput(),
          });
        }
      } catch (error) {
        setLoadError(error);
      }
    };
    load();
  }, [editing, id, searchParams]);

  if (loadError) return <ErrorState error={loadError} />;
  if (!form) return <Loading />;

  const submit = async (event) => {
    event.preventDefault();
    const clientErrors = Object.fromEntries(Object.entries(validateParams(form.params)).map(([k, v]) => [k, t(v)]));
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }
    setSaving(true);
    setErrors({});
    const payload = sessionPayload({ ...form, brewedAt: fromLocalInput(form.brewedAt) });
    try {
      const saved = editing ? await api.sessions.update(id, payload) : await api.sessions.create(payload);
      navigate(`/sessions/${saved.id}`);
    } catch (error) {
      const fieldErrors = error.fieldErrors ?? {};
      setErrors(Object.keys(fieldErrors).length ? fieldErrors : { form: error.message });
      setSaving(false);
    }
  };

  const visibleTeas = teas.filter((tea) => !tea.archived || tea.id === form.params.tea);

  const changeParams = (next) => {
    const previous = form.params;
    const touched = PRESET_FIELDS.some((f) => next[f] !== previous[f]);
    if (touched) setCustomized(true);
    let params = next;
    if (!editing && !customized && !touched && (next.tea !== previous.tea || next.method !== previous.method)) {
      params = withPreset(next, teas.find((tea) => tea.id === next.tea)?.kind);
    }
    setForm({ ...form, params });
  };

  return (
    <div className="narrow">
      <PageHeader glyph="記" title={editing ? t("session.editTitle") : t("session.newTitle")} />
      <form className="card form" onSubmit={submit} noValidate>
        <BrewParams value={form.params} onChange={changeParams} teas={visibleTeas} errors={errors} />
        <Field label={t("fields.brewed_at")} error={errors.brewed_at}>
          <input type="datetime-local" value={form.brewedAt} onChange={(e) => setForm({ ...form, brewedAt: e.target.value })} required />
        </Field>
        <div className="field">
          <span className="field__label">{t("fields.infusions")}</span>
          <InfusionEditor value={form.infusions} onChange={(infusions) => setForm({ ...form, infusions })} error={errors.infusions} />
        </div>
        <TastingFields value={form.tasting} onChange={(tasting) => setForm({ ...form, tasting })} errors={errors} />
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
