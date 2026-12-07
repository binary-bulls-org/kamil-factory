import { useI18n } from "@/i18n/I18nProvider";
import { RATING_MAX, RATING_MIN } from "@/lib/constants";

const VALUES = Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, i) => i + RATING_MIN);

/** 1–10 picker. Clicking the chosen value again clears it. */
export default function RatingPicker({ value, onChange, label, compact = false, id }) {
  const { t } = useI18n();
  return (
    <div className={`rating-picker ${compact ? "rating-picker--compact" : ""}`}>
      <div className="rating-picker__row" role="radiogroup" aria-label={label} id={id}>
        {VALUES.map((n) => {
          const selected = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={t("rating.label", { value: n })}
              className={`rating-picker__dot ${selected ? "is-selected" : ""} ${value && n <= value ? "is-filled" : ""}`}
              onClick={() => onChange(selected ? null : n)}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}
