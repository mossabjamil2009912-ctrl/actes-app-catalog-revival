import { createHash } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin as db } from "@/lib/desk/db.server";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const address = () => getRequestHeader("cf-connecting-ip") ?? "none";

async function take(key: string, limit: number, seconds: number) {
  const { data, error } = await db.rpc("take_desk_team_attempt", {
    _key: key,
    _limit: limit,
    _seconds: seconds,
  });
  return !error && data === true;
}

/** Every password check takes an attempt first: 5 per 15 minutes from one address, 50 per hour for the account. */
export async function takeCloudLoginAttempt(email: string) {
  const keys = [hash(`person:cloud:${email}:${address()}`), hash(`person:cloud:${email}`)] as const;
  const allowed = (await take(keys[0], 5, 900)) && (await take(keys[1], 50, 3600));
  return { allowed, keys };
}

/** Only wrong passwords may use up a limit. */
export async function clearCloudLoginAttempts(keys: readonly string[]) {
  await db.from("desk_device_login_limits").delete().in("key", [...keys]);
}

/** New accounts from one address are limited, so the open sign-up cannot be flooded. */
export async function takeCloudSignupAttempt() {
  return take(hash(`cloud-signup:${address()}`), 5, 3600);
}
