/** 75 -> "1:15", 3600 -> "1:00:00". Negative values are shown as zero. */
export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Compact human duration: 45 -> "45 s", 90 -> "1 min 30 s", 7200 -> "2 h". */
export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds} s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [];
  if (h) parts.push(`${h} h`);
  if (m) parts.push(`${m} min`);
  if (s) parts.push(`${s} s`);
  return parts.join(" ");
}

export function formatRatio(leafGrams, waterMl) {
  const grams = Number(leafGrams);
  if (!grams || !waterMl) return "—";
  return `1:${Math.round(waterMl / grams)}`;
}

export function formatDate(value, locale, options = { day: "numeric", month: "long", year: "numeric" }) {
  if (!value) return "";
  return new Intl.DateTimeFormat(locale, options).format(new Date(value));
}

export function formatDateTime(value, locale) {
  return formatDate(value, locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function monthKey(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(value) {
  const d = value ? new Date(value) : new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function fromLocalInput(text) {
  return new Date(text).toISOString();
}
