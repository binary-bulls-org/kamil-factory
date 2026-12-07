import { useI18n } from "@/i18n/I18nProvider";
import { FLAVOR_TAGS } from "@/lib/constants";

export default function TagPicker({ value = [], onChange, label }) {
  const { t } = useI18n();
  const toggle = (tag) => onChange(value.includes(tag) ? value.filter((x) => x !== tag) : [...value, tag]);
  return (
    <div className="tags" role="group" aria-label={label}>
      {FLAVOR_TAGS.map((tag) => {
        const on = value.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            className={`tag ${on ? "is-on" : ""}`}
            aria-pressed={on}
            onClick={() => toggle(tag)}
          >
            {t(`tags.${tag}`)}
          </button>
        );
      })}
    </div>
  );
}
