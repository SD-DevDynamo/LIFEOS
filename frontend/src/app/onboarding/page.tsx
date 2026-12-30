import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Logo } from "@/components/brand";
import { OnboardingForm } from "@/components/profile/onboarding-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getMe } from "@/lib/server/session";

export const metadata: Metadata = { title: "Welcome" };

export default function OnboardingPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-8 sm:py-12">
      <div className="mb-8">
        <Logo href="/onboarding" />
      </div>
      <Suspense fallback={<OnboardingSkeleton />}>
        <Onboarding />
      </Suspense>
    </div>
  );
}

async function Onboarding() {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.profile.onboarded) redirect("/dashboard");
  return (
    <main>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome, {me.profile.name}</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        A few quick choices so LifeOS fits your day. Everything here can be changed later in Settings.
      </p>
      <OnboardingForm me={me} />
    </main>
  );
}

function OnboardingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-80" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
