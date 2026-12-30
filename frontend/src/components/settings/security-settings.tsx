"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Laptop, Smartphone } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { logout } from "@/components/app/logout";
import { PasswordInput } from "@/components/auth/password-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { applyServerErrors, passwordRules } from "@/lib/forms";

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password."),
    new_password: z
      .string()
      .min(passwordRules.min, `Use at least ${passwordRules.min} characters.`)
      .max(passwordRules.max, `Use at most ${passwordRules.max} characters.`),
    confirm: z.string(),
  })
  .refine((v) => v.new_password === v.confirm, {
    path: ["confirm"],
    message: "The two passwords don't match.",
  });
type PasswordValues = z.infer<typeof passwordSchema>;

export function ChangePassword() {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: "", new_password: "", confirm: "" },
  });

  async function onSubmit(v: PasswordValues) {
    setFormError(null);
    try {
      await unwrap(
        api.POST("/api/auth/change-password", {
          body: { current_password: v.current_password, new_password: v.new_password },
        }),
      );
      form.reset();
      await queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
      toast.success("Password changed. Your other devices have been logged out.");
    } catch (err) {
      setFormError(applyServerErrors(form, err));
    }
  }

  const fields = [
    { name: "current_password", label: "Current password", autoComplete: "current-password" },
    { name: "new_password", label: "New password", autoComplete: "new-password" },
    { name: "confirm", label: "Type the new password again", autoComplete: "new-password" },
  ] as const;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>Changing it logs you out on your other devices.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            {formError && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            {fields.map((f) => (
              <Controller
                key={f.name}
                name={f.name}
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={f.name}>{f.label}</FieldLabel>
                    <PasswordInput
                      {...field}
                      id={f.name}
                      autoComplete={f.autoComplete}
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            ))}
            <div className="flex justify-end">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Saving…" : "Change password"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

const SESSIONS_KEY = ["auth", "sessions"] as const;

function deviceName(ua: string | null | undefined): { label: string; mobile: boolean } {
  if (!ua) return { label: "Unknown device", mobile: false };
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iOS/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return { label: os ? `${browser} on ${os}` : browser, mobile };
}

export function Devices() {
  const queryClient = useQueryClient();
  const sessions = useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: () => unwrap(api.GET("/api/auth/sessions")),
  });
  const revoke = useMutation({
    mutationFn: (s: Schemas["SessionOut"]) =>
      unwrap(api.DELETE("/api/auth/sessions/{session_id}", { params: { path: { session_id: s.id } } })),
    onSuccess: (_data, s) => {
      if (s.current) {
        // A full page load on purpose: it drops every cached query from the old session.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login");
        return;
      }
      toast.success("That device has been logged out.");
      void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Logged-in devices</CardTitle>
        <CardDescription>Log out of any device you don&apos;t recognise.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {sessions.isPending ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading devices">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : sessions.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-4">
              {errorMessage(sessions.error)}
              <Button variant="outline" size="sm" onClick={() => sessions.refetch()}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <ul className="divide-y rounded-lg border">
            {sessions.data.map((s) => {
              const d = deviceName(s.user_agent);
              const Icon = d.mobile ? Smartphone : Laptop;
              return (
                <li key={s.id} className="flex items-center gap-3 px-3 py-3">
                  <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {d.label}
                      {s.current && <Badge variant="secondary">This device</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Active {formatDistanceToNow(new Date(s.last_used_at), { addSuffix: true })}
                      {s.ip_address ? ` · ${s.ip_address}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11 sm:min-h-0"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(s)}
                  >
                    Log out
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex justify-end">
          <Button variant="destructive" onClick={() => logout(true)}>
            Log out everywhere
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
