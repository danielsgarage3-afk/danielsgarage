/**
 * Checks whether an ISO timestamp falls within an inclusive YYYY-MM-DD range.
 */
export function isWithinDateRange(
  isoDate: string,
  desde: string,
  hasta: string
): boolean {
  if (!desde && !hasta) return true;
  const datePart = isoDate.slice(0, 10);
  if (desde && datePart < desde) return false;
  if (hasta && datePart > hasta) return false;
  return true;
}
