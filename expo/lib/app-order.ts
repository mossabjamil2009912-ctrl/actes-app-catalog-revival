import AsyncStorage from "@react-native-async-storage/async-storage";

import { SITE_ORIGIN } from "./app-list";

// The order of the app list is one for every device and is kept on the site; the phone keeps the
// last order it saw so the list opens in place before the site answers.
// Mirrors src/lib/launcher-order.ts.

/** Posted by the site's /gate page, followed by the pass that lets this phone save a new order. */
export const ORDER_PASS_MESSAGE = "actes-order:";

const ORDER_URL = `${SITE_ORIGIN}/api/public/launcher-order`;
const CACHE_KEY = "actes-launcher-order";
let pass = "";

/** Keeps the pass the entry-code page hands over; true when the message was one. */
export function takeOrderPass(message: string): boolean {
  if (!message.startsWith(ORDER_PASS_MESSAGE)) return false;
  pass = message.slice(ORDER_PASS_MESSAGE.length);
  return true;
}

/** Puts items in the saved order; unknown ids are ignored and new apps keep their place at the end. */
export function applyOrder<T extends { id: string }>(items: readonly T[], order: readonly string[]): T[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  return items
    .map((item, index) => ({ item, index, rank: rank.get(item.id) }))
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

function asOrder(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((id) => typeof id === "string") ? (value as string[]) : null;
}

/** The order this phone saw last; empty on first use. */
export async function cachedOrder(): Promise<string[]> {
  try {
    return asOrder(JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) ?? "[]")) ?? [];
  } catch {
    return [];
  }
}

/** The order saved on the site, or null when the site could not be reached. */
export async function fetchOrder(): Promise<string[] | null> {
  try {
    const response = await fetch(`${ORDER_URL}?v=${Date.now()}`);
    if (!response.ok) return null;
    const order = asOrder(((await response.json()) as { order?: unknown }).order);
    if (order) AsyncStorage.setItem(CACHE_KEY, JSON.stringify(order)).catch(() => {});
    return order;
  } catch {
    return null;
  }
}

/** Saves the order for every device; false when the site refused or could not be reached. */
export async function saveOrder(order: string[]): Promise<boolean> {
  try {
    const response = await fetch(ORDER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${pass}` },
      body: JSON.stringify({ order }),
    });
    if (!response.ok) return false;
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(order)).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
