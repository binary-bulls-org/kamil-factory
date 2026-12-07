import { useI18n } from "@/i18n/I18nProvider";
import { DIMENSIONS } from "@/lib/constants";

import Field from "./Field";
import RatingPicker from "./RatingPicker";
import ScaleSlider from "./ScaleSlider";
import TagPicker from "./TagPicker";

/** Overall rating, flavour profile, flavour notes and free-text notes. */
export default function TastingFields({ value, onChange, errors = {} }) {
  const { t } = useI18n();
  const set = (field) => (next) => onChange({ ...value, [field]: next });

  return (
    <div className="tasting">
      <div className="field">
        <span className="field__label" id="rating-label">
          {t("fields.rating")}
        </span>
        <div className="tasting__rating">
          <RatingPicker value={value.rating ?? null} onChange={set("rating")} label={t("fields.rating")} />
        </div>
        {errors.rating && <p className="field__error">{errors.rating}</p>}
      </div>

      <fieldset className="tasting__profile">
        <legend className="field__label">
          {t("fields.profile")} <span className="field__optional">· {t("common.optional")}</span>
        </legend>
        {DIMENSIONS.map((dimension) => (
          <ScaleSlider key={dimension} label={t(`dimensions.${dimension}`)} value={value[dimension] ?? null} onChange={set(dimension)} />
        ))}
      </fieldset>

      <div className="field">
        <span className="field__label">
          {t("fields.flavor_tags")} <span className="field__optional">· {t("common.optional")}</span>
        </span>
        <TagPicker value={value.flavor_tags ?? []} onChange={set("flavor_tags")} label={t("fields.flavor_tags")} />
      </div>

      <Field label={t("fields.notes")} optional={t("common.optional")} error={errors.notes}>
        <textarea rows={4} value={value.notes ?? ""} onChange={(e) => set("notes")(e.target.value)} placeholder={t("fields.notes_placeholder")} />
      </Field>
    </div>
  );
}
