/** Browser-safe rules for the saved order of the app list, shared by every device. */

/** Posted by /gate to the phone app, followed by the pass that lets it save a new order. */
export const ORDER_PASS_MESSAGE = "actes-order:";

/** Puts items in the saved order; ids the list no longer has are ignored and new apps keep their place at the end. */
export function applyOrder<T>(items: readonly T[], order: readonly string[], idOf: (item: T) => string): T[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  return items
    .map((item, index) => ({ item, index, rank: rank.get(idOf(item)) }))
    .sort((a, b) => (a.rank ?? order.length + a.index) - (b.rank ?? order.length + b.index))
    .map((entry) => entry.item);
}

/** Swaps the places of two apps and leaves every other app where it is. */
export function swapPlaces(ids: readonly string[], a: string, b: string): string[] {
  const next = [...ids];
  const from = next.indexOf(a);
  const to = next.indexOf(b);
  if (from < 0 || to < 0 || from === to) return next;
  next[from] = b;
  next[to] = a;
  return next;
}

/** A saved order holds every current app exactly once; anything else is refused. */
export function validOrder(order: readonly string[], known: readonly string[]): boolean {
  return order.length === known.length && new Set(order).size === order.length && order.every((id) => known.includes(id));
}
