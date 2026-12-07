import { useId } from "react";

import { useI18n } from "@/i18n/I18nProvider";

/** A 1–10 slider that can stay "not rated" until touched. */
export default function ScaleSlider({ label, value, onChange }) {
  const { t } = useI18n();
  const id = useId();
  const unset = value === null || value === undefined;
  return (
    <div className={`scale ${unset ? "scale--unset" : ""}`}>
      <label htmlFor={id} className="scale__label">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={1}
        max={10}
        step={1}
        value={unset ? 5 : value}
        onChange={(e) => onChange(Number(e.target.value))}
        onClick={(e) => unset && onChange(Number(e.currentTarget.value))}
        aria-valuetext={unset ? t("rating.notSet") : String(value)}
        className="scale__input"
      />
      <span className="scale__value">{unset ? "—" : value}</span>
      <button
        type="button"
        className="scale__clear"
        onClick={() => onChange(null)}
        disabled={unset}
        aria-label={`${t("common.clear")}: ${label}`}
      >
        ×
      </button>
    </div>
  );
}
