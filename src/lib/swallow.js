/** Swallow dishes (semo, pounded yam, etc.) are ordered with a soup and an optional protein. */
export const SWALLOW_IDS = [42, 43, 44, 45, 46];

export const isSwallow = (id) => SWALLOW_IDS.includes(Number(id));

// These sit under "Protein" in the menu but are complete dishes (isi-ewu, pepper soup, nkwobi), not side proteins.
const NOT_SIDE_PROTEIN = [2, 50, 60];

export function comboOptions(items) {
  const available = items.filter((item) => item.isAvailable !== false);
  return {
    soups: available.filter((item) => item.category === "Soups"),
    proteins: available.filter((item) => item.category === "Protein" && !NOT_SIDE_PROTEIN.includes(item.id)),
  };
}

export const comboTotal = (swallow, soup, protein) =>
  [swallow, soup, protein].filter(Boolean).reduce((sum, item) => sum + Number(item.price || 0), 0);
