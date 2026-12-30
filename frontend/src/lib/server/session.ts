import "server-only";

import { cookies } from "next/headers";

import type { Me } from "@/lib/api/client";
import { SESSION_COOKIE } from "@/lib/constants";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:8000").replace(/\/$/, "");

/**
 * Check the session on the server by calling FastAPI's /api/auth/me with the
 * user's cookie. Returns null when logged out or the session is no longer valid.
 */
export async function getMe(): Promise<Me | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    accept: "application/json",
  };
  const secret = process.env.LIFEOS_PROXY_SECRET;
  if (secret) headers["x-lifeos-proxy"] = secret;

  const res = await fetch(`${BACKEND_URL}/api/auth/me`, { headers, cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`Session check failed with status ${res.status}`);
  return (await res.json()) as Me;
}
