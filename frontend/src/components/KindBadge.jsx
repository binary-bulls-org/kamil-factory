import { useI18n } from "@/i18n/I18nProvider";
import { KIND_GLYPHS } from "@/lib/constants";

export function KindGlyph({ kind, className = "" }) {
  return (
    <span className={`kind-glyph kind-glyph--${kind} ${className}`} aria-hidden="true">
      {KIND_GLYPHS[kind] ?? "茶"}
    </span>
  );
}

export default function KindBadge({ kind }) {
  const { t } = useI18n();
  return (
    <span className={`kind-badge kind-badge--${kind}`}>
      <KindGlyph kind={kind} />
      {t(`kinds.${kind}`)}
    </span>
  );
}
