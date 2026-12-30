"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { PasswordInput } from "@/components/auth/password-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, unwrap } from "@/lib/api/client";
import { applyServerErrors, passwordRules } from "@/lib/forms";

export function ResetPassword() {
  const token = useSearchParams().get("token");
  return token ? <ChooseNewPassword token={token} /> : <RequestLink />;
}

const requestSchema = z.object({ email: z.string().trim().min(1, "Enter your email.").max(254) });

function RequestLink() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const options = useQuery({
    queryKey: ["auth-options"],
    queryFn: () => unwrap(api.GET("/api/auth/options")),
    staleTime: Infinity,
  });
  const form = useForm<z.infer<typeof requestSchema>>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: z.infer<typeof requestSchema>) {
    setFormError(null);
    try {
      const res = await unwrap(api.POST("/api/auth/forgot-password", { body: values }));
      setSentMessage(res.message);
    } catch (err) {
      setFormError(applyServerErrors(form, err));
    }
  }

  if (options.isPending) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-11 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (options.isError || !options.data.password_reset_enabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Password reset isn&apos;t available</CardTitle>
          <CardDescription>
            {options.isError
              ? "We couldn't reach LifeOS. Please try again in a moment."
              : "This LifeOS server can't send reset emails yet."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Back to log in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>
          Enter your email and we&apos;ll send you a link that works for 30 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {sentMessage ? (
          <Alert role="status">
            <AlertDescription>{sentMessage}</AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              {formError && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
              <Controller
                name="email"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    <Input
                      {...field}
                      id="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Sending…" : "Send reset link"}
              </Button>
            </FieldGroup>
          </form>
        )}
        <p className="text-center text-sm">
          <Link href="/login" className="text-muted-foreground underline-offset-4 hover:underline">
            Back to log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

const newPasswordSchema = z
  .object({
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

function ChooseNewPassword({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof newPasswordSchema>>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { new_password: "", confirm: "" },
  });

  async function onSubmit(values: z.infer<typeof newPasswordSchema>) {
    setFormError(null);
    try {
      await unwrap(
        api.POST("/api/auth/reset-password", {
          body: { token, new_password: values.new_password },
        }),
      );
      setDone(true);
    } catch (err) {
      setFormError(applyServerErrors(form, err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{done ? "Password updated" : "Choose a new password"}</CardTitle>
        <CardDescription>
          {done
            ? "You've been logged out on every device. Log in with your new password."
            : "This will log you out on every device."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {done ? (
          <Button asChild size="lg" className="w-full">
            <Link href="/login">Log in</Link>
          </Button>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              {formError && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>
                    {formError}{" "}
                    <Link href="/reset-password" className="underline underline-offset-4">
                      Request a new link
                    </Link>
                  </AlertDescription>
                </Alert>
              )}
              <Controller
                name="new_password"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="new_password">New password</FieldLabel>
                    <PasswordInput
                      {...field}
                      id="new_password"
                      autoComplete="new-password"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <Controller
                name="confirm"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="confirm">Type it again</FieldLabel>
                    <PasswordInput
                      {...field}
                      id="confirm"
                      autoComplete="new-password"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Saving…" : "Save new password"}
              </Button>
            </FieldGroup>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
