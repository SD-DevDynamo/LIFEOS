import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPassword } from "@/components/auth/reset-password";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-11 w-full" />
          </CardContent>
        </Card>
      }
    >
      <ResetPassword />
    </Suspense>
  );
}
