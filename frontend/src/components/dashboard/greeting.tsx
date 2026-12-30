"use client";

import { useSyncExternalStore } from "react";

export function partOfDay(hour: number) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// The current minute as a store: updates without effects, and the server
// render (which can't know the user's clock) gets null.
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
}
const currentMinute = () => Math.floor(Date.now() / 60_000);
const noTimeOnServer = () => null;

/** Hour (0–23) and a long date label in the user's time zone; null until mounted. */
export function useLocalClock(tz: string): {
  hour: number | null;
  dateLabel: string;
} {
  const minute = useSyncExternalStore(subscribe, currentMinute, noTimeOnServer);
  if (minute === null) return { hour: null, dateLabel: "\u00a0" };
  const now = new Date(minute * 60_000);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: tz,
    }).format(now),
  );
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: tz,
  }).format(now);
  return { hour, dateLabel };
}
