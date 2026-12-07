/** localStorage that never throws (private mode, quota, disabled storage). */

export function loadJSON(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the app still works, it just forgets */
  }
}

export function removeKey(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const BREW_DRAFT_KEY = "czarka.brewDraft";
export const LANGUAGE_KEY = "czarka.language";
export const THEME_KEY = "czarka.theme";
export const SOUND_KEY = "czarka.sound";
