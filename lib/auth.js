import crypto from "node:crypto";
import { cookies } from "next/headers";
import { get, run } from "./db";

const COOKIE = "ssh_session";
const DAYS = 30;

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pw, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return false;
  const h = crypto.scryptSync(pw, salt, 64);
  const s = Buffer.from(hash, "hex");
  return s.length === h.length && crypto.timingSafeEqual(h, s);
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + DAYS * 864e5);
  run("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", token, userId, expires.toISOString());
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires, secure: process.env.NODE_ENV === "production" });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) run("DELETE FROM sessions WHERE token=?", t);
  jar.delete(COOKIE);
}

export function publicUser(u) {
  if (!u) return null;
  const { pass_hash, ...rest } = u;
  return { ...rest, subjects: safeJson(rest.subjects, []), teaches: safeJson(rest.teaches, []) };
}

export function safeJson(s, fallback) {
  try {
    return s ? JSON.parse(s) : fallback;
  } catch {
    return fallback;
  }
}

export async function currentUser() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (!t) return null;
  const row = get(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token=? AND s.expires_at > ?",
    t,
    new Date().toISOString()
  );
  return row ? publicUser(row) : null;
}
