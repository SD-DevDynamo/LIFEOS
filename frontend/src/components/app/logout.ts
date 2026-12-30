"use client";

import { toast } from "sonner";

import { api, errorMessage, unwrap } from "@/lib/api/client";

/** Log out, then do a full page load so no cached data from this user stays in memory. */
export async function logout(everywhere = false) {
  try {
    await unwrap(everywhere ? api.POST("/api/auth/logout-all") : api.POST("/api/auth/logout"));
  } catch (err) {
    toast.error(errorMessage(err));
    return;
  }
  // A full page load on purpose: it drops every cached query from the old session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}
