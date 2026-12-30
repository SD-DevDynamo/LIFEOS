import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import { MeProvider } from "@/components/app/me-context";
import { Skeleton } from "@/components/ui/skeleton";
import { getMe } from "@/lib/server/session";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <SessionGate>{children}</SessionGate>
    </Suspense>
  );
}

/** Checks the session on the server before any protected page renders. */
async function SessionGate({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.profile.onboarded) redirect("/onboarding");
  return (
    <MeProvider me={me}>
      <AppShell>{children}</AppShell>
    </MeProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]" aria-busy="true" aria-label="Loading">
      <div className="hidden border-r bg-sidebar p-5 md:block">
        <Skeleton className="h-8 w-28" />
        <div className="mt-8 space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-20 md:px-8 md:pt-10">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
