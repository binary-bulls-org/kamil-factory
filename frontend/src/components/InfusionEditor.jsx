import { useI18n } from "@/i18n/I18nProvider";
import { MAX_INFUSIONS, numeral } from "@/lib/constants";

import RatingPicker from "./RatingPicker";

/** Editable list of infusions: [{ seconds, rating, note }] */
export default function InfusionEditor({ value, onChange, error }) {
  const { t } = useI18n();
  const update = (index, patch) => onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const remove = (index) => onChange(value.filter((_, i) => i !== index));
  const add = () => {
    const last = value[value.length - 1]?.seconds ?? 20;
    onChange([...value, { seconds: last + 5, rating: null, note: "" }]);
  };

  return (
    <div className="infusion-editor">
      {value.length === 0 && <p className="muted">{t("session.noInfusions")}</p>}
      <ol className="infusion-editor__list">
        {value.map((infusion, index) => (
          <li key={index} className="infusion-editor__item">
            <span className="infusion-editor__numeral" aria-hidden="true">
              {numeral(index + 1)}
            </span>
            <label className="infusion-editor__seconds">
              <span className="visually-hidden">
                {t("brew.infusion", { n: index + 1 })} — {t("session.seconds")}
              </span>
              <input
                type="number"
                min={1}
                max={86400}
                inputMode="numeric"
                value={infusion.seconds}
                onChange={(e) => update(index, { seconds: e.target.value === "" ? "" : Number(e.target.value) })}
              />
              <span aria-hidden="true">{t("common.seconds")}</span>
            </label>
            <RatingPicker
              compact
              value={infusion.rating ?? null}
              onChange={(rating) => update(index, { rating })}
              label={`${t("brew.infusion", { n: index + 1 })} — ${t("fields.rating")}`}
            />
            <input
              type="text"
              className="infusion-editor__note"
              placeholder={t("session.infusionNote")}
              aria-label={`${t("brew.infusion", { n: index + 1 })} — ${t("session.infusionNote")}`}
              maxLength={200}
              value={infusion.note ?? ""}
              onChange={(e) => update(index, { note: e.target.value })}
            />
            <button
              type="button"
              className="icon-btn"
              onClick={() => remove(index)}
              aria-label={t("brew.removeInfusion", { n: index + 1 })}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      {value.length < MAX_INFUSIONS && (
        <button type="button" className="btn btn--ghost btn--small" onClick={add}>
          + {t("session.addInfusion")}
        </button>
      )}
    </div>
  );
}
