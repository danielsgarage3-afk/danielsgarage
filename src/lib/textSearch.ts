/**
 * Normalizes text by removing accents/diacritics and converting to lowercase.
 */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Checks whether all search words (accent-insensitive) appear in the target text.
 */
export function matchesSmartSearch(text: string, query: string): boolean {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return true;
  const normalizedText = normalizeText(text);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => normalizedText.includes(token));
}
