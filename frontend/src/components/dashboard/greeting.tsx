"use client";

import { useSyncExternalStore } from "react";

import { useMe } from "@/components/app/me-context";

function partOfDay(hour: number) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// The current minute, as a store, so the greeting updates without effects
// and the server render (which can't know the user's clock) shows a neutral text.
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
}
const currentMinute = () => Math.floor(Date.now() / 60_000);
const noTimeOnServer = () => null;

/** Greeting and today's date in the user's own time zone. */
export function Greeting() {
  const me = useMe();
  const tz = me.profile.timezone;
  const minute = useSyncExternalStore(subscribe, currentMinute, noTimeOnServer);
  const now = minute === null ? null : new Date(minute * 60_000);

  const hour = now
    ? Number(
        new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now),
      )
    : null;
  const date = now
    ? new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: tz,
      }).format(now)
    : "\u00a0";

  return (
    <header>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {hour === null ? "Hello" : partOfDay(hour)}, {me.profile.name}
      </h1>
      <p className="mt-1 text-muted-foreground">{date}</p>
    </header>
  );
}
