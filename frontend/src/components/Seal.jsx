import { useI18n } from "@/i18n/I18nProvider";

/** A vermilion hanko stamp showing a 1–10 rating. */
export default function Seal({ value, size = "md", className = "" }) {
  const { t } = useI18n();
  const empty = value === null || value === undefined;
  return (
    <span
      className={`seal seal--${size} ${empty ? "seal--empty" : ""} ${className}`}
      title={empty ? t("rating.notSet") : t("rating.label", { value })}
      aria-label={empty ? t("rating.notSet") : t("rating.label", { value })}
      role="img"
    >
      <span aria-hidden="true">{empty ? "—" : value}</span>
    </span>
  );
}
