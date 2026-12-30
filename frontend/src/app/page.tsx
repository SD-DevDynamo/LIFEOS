import { Activity, BookOpen, CheckSquare, Smile, Sparkles, Wallet } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";

const AREAS = [
  { icon: Activity, label: "Health", text: "Sleep, water and exercise", colour: "text-health" },
  { icon: Wallet, label: "Money", text: "Spending, budgets and savings", colour: "text-money" },
  { icon: CheckSquare, label: "Tasks", text: "To-dos and reminders", colour: "text-tasks" },
  { icon: BookOpen, label: "Study", text: "Focus timer and sessions", colour: "text-study" },
  { icon: Sparkles, label: "Habits", text: "Streaks that forgive a day off", colour: "text-habits" },
  { icon: Smile, label: "Mood", text: "Check-ins and a short journal", colour: "text-mood" },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
        <Logo />
        <Button asChild variant="ghost">
          <Link href="/login">Log in</Link>
        </Button>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4">
        <section className="py-12 sm:py-20">
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Your whole day in one calm place.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground text-pretty">
            Log sleep, money, tasks, study, habits and mood in a few taps. Over time LifeOS shows how
            they connect, like how your mood tends to follow a good night&apos;s sleep.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/signup">Create a free account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">I already have one</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="areas" className="pb-16">
          <h2 id="areas" className="sr-only">
            What you can track
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.map(({ icon: Icon, label, text, colour }) => (
              <li key={label} className="flex items-start gap-3 rounded-xl border bg-card p-4">
                <Icon className={`mt-0.5 size-5 ${colour}`} aria-hidden />
                <div>
                  <p className="font-medium">{label}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-muted-foreground">
        Your data stays yours. No ads and no tracking.
      </footer>
    </div>
  );
}
