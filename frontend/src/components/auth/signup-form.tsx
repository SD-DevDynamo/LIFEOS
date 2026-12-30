"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { PasswordInput } from "@/components/auth/password-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, unwrap } from "@/lib/api/client";
import { applyServerErrors, passwordRules } from "@/lib/forms";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(1, "Tell us what to call you.").max(200),
  email: z.email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(passwordRules.min, `Use at least ${passwordRules.min} characters.`)
    .max(passwordRules.max, `Use at most ${passwordRules.max} characters.`),
  gender: z.enum(["male", "female"], { error: "Choose one." }),
  age: z
    .number({ error: "Enter your age." })
    .int("Whole years only.")
    .min(10, "You need to be at least 10.")
    .max(110, "Please check your age."),
  remember_me: z.boolean(),
});
type Values = z.infer<typeof schema>;

function browserTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function SignupForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      remember_me: false,
      gender: undefined as unknown as "male",
      age: Number.NaN,
    },
  });

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      await unwrap(
        api.POST("/api/auth/signup", { body: { ...values, timezone: browserTimezone() } }),
      );
      router.replace("/onboarding");
      router.refresh();
    } catch (err) {
      setFormError(applyServerErrors(form, err));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {formError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input {...field} id="name" autoComplete="given-name" aria-invalid={fieldState.invalid} />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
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
        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <PasswordInput
                {...field}
                id="password"
                autoComplete="new-password"
                aria-invalid={fieldState.invalid}
                aria-describedby="password-help"
              />
              <FieldDescription id="password-help">
                At least 10 characters. A short phrase is easy to remember and hard to guess.
              </FieldDescription>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <div className="grid grid-cols-[1fr_7rem] gap-4">
          <Controller
            name="gender"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel id="gender-label">Gender</FieldLabel>
                <div role="radiogroup" aria-labelledby="gender-label" className="grid grid-cols-2 gap-2">
                  {(["male", "female"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={field.value === g}
                      onClick={() => field.onChange(g)}
                      className={cn(
                        "h-11 rounded-lg border text-sm font-medium capitalize transition-colors sm:h-9",
                        field.value === g ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted",
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="age"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="age">Age</FieldLabel>
                <Input
                  id="age"
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={110}
                  value={Number.isFinite(field.value) ? field.value : ""}
                  onChange={(e) => field.onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </div>
        <Controller
          name="remember_me"
          control={form.control}
          render={({ field }) => (
            <Field orientation="horizontal" className="min-h-11 sm:min-h-0">
              <Checkbox
                id="remember_me"
                checked={field.value}
                onCheckedChange={(v) => field.onChange(v === true)}
              />
              <FieldLabel htmlFor="remember_me" className="font-normal">
                Remember me for 30 days
              </FieldLabel>
            </Field>
          )}
        />
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Creating your account…" : "Create account"}
        </Button>
      </FieldGroup>
    </form>
  );
}
