import { useI18n } from "@/i18n/I18nProvider";
import { METHODS, VESSELS } from "@/lib/constants";
import { formatRatio } from "@/lib/format";

import Field from "./Field";
import Segmented from "./Segmented";

/**
 * Tea + method + vessel + leaf/water/temperature fields.
 * value: { tea, method, vessel, leaf_grams, water_ml, water_temp_c, water_note }
 */
export default function BrewParams({ value, onChange, teas, errors = {} }) {
  const { t } = useI18n();
  const set = (field, cast = (x) => x) => (e) => onChange({ ...value, [field]: cast(e.target.value) });
  const number = (x) => (x === "" ? "" : Number(x));

  return (
    <div className="brew-params">
      <Field label={t("fields.tea")} error={errors.tea}>
        <select value={value.tea ?? ""} onChange={set("tea", (x) => (x === "" ? null : Number(x)))} required>
          <option value="">{t("brew.chooseTea")}</option>
          {teas.map((tea) => (
            <option key={tea.id} value={tea.id}>
              {tea.name} · {t(`kinds.${tea.kind}`)}
            </option>
          ))}
        </select>
      </Field>

      <div className="field">
        <span className="field__label">{t("fields.method")}</span>
        <Segmented
          name="method"
          label={t("fields.method")}
          value={value.method}
          onChange={(method) => onChange({ ...value, method })}
          options={METHODS.map((m) => ({ value: m, label: t(`methods.${m}`) }))}
        />
      </div>

      <div className="brew-params__grid">
        <Field label={t("fields.vessel")} error={errors.vessel}>
          <select value={value.vessel} onChange={set("vessel")}>
            {VESSELS.map((v) => (
              <option key={v} value={v}>
                {t(`vessels.${v}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("fields.leaf_grams")} error={errors.leaf_grams}>
          <input type="number" min={0.1} max={500} step={0.1} inputMode="decimal" value={value.leaf_grams} onChange={set("leaf_grams", number)} required />
        </Field>
        <Field label={t("fields.water_ml")} error={errors.water_ml}>
          <input type="number" min={10} max={5000} step={5} inputMode="numeric" value={value.water_ml} onChange={set("water_ml", number)} required />
        </Field>
        <Field label={t("fields.water_temp_c")} error={errors.water_temp_c}>
          <input type="number" min={1} max={100} inputMode="numeric" value={value.water_temp_c} onChange={set("water_temp_c", number)} required />
        </Field>
        <div className="field">
          <span className="field__label">{t("fields.ratio")}</span>
          <output className="brew-params__ratio">{formatRatio(value.leaf_grams, value.water_ml)}</output>
        </div>
      </div>

      <Field label={t("fields.water_note")} optional={t("common.optional")} error={errors.water_note}>
        <input type="text" maxLength={120} value={value.water_note ?? ""} onChange={set("water_note")} placeholder={t("fields.water_note_placeholder")} />
      </Field>
    </div>
  );
}
