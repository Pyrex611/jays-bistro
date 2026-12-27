const KEY = "jb:favorites:v1";

/** Favorited dish ids on this device (until accounts exist). */
export function loadFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? [...new Set(raw.filter((id) => Number.isInteger(id) && id > 0))] : [];
  } catch {
    return [];
  }
}

export function saveFavorites(ids) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))]));
  } catch {
    /* private mode / storage full: favorites still work for this visit */
  }
}
