"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { ME_KEY, useMe } from "@/components/app/me-context";
import {
  CurrencyField,
  modulesSchema,
  ModulesField,
  TARGET_FIELD_MAP,
  targetsSchema,
  TargetsFields,
  targetsToApi,
  TimezoneField,
} from "@/components/profile/profile-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorMessage, unwrap, type Me } from "@/lib/api/client";
import { applyServerErrors } from "@/lib/forms";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(1, "Tell us what to call you.").max(200),
  timezone: z.string().min(1),
  currency: z.string().regex(/^[A-Z]{3}$/),
  targets: targetsSchema,
  enabled_modules: modulesSchema.min(1, "Keep at least one area turned on."),
});
type Values = z.infer<typeof schema>;

function toValues(me: Me): Values {
  const p = me.profile;
  return {
    name: p.name,
    timezone: p.timezone,
    currency: p.currency,
    targets: {
      sleep_hours: p.targets.sleep_minutes / 60,
      water_ml: p.targets.water_ml,
      exercise_minutes: p.targets.exercise_minutes,
      study_minutes: p.targets.study_minutes,
    },
    enabled_modules: p.enabled_modules,
  };
}

export function ProfileSettings() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(me) });

  async function onSubmit(v: Values) {
    setFormError(null);
    try {
      const profile = await unwrap(
        api.PATCH("/api/profile", {
          body: {
            name: v.name,
            timezone: v.timezone,
            currency: v.currency,
            targets: targetsToApi(v.targets),
            enabled_modules: v.enabled_modules,
          },
        }),
      );
      const next = { ...me, profile };
      queryClient.setQueryData(ME_KEY, next);
      form.reset(toValues(next));
      toast.success("Settings saved");
    } catch (err) {
      setFormError(applyServerErrors(form, err, TARGET_FIELD_MAP));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Your name, time zone, currency, targets and visible areas.</CardDescription>
      </CardHeader>
      <CardContent>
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
            <div className="grid gap-6 sm:grid-cols-2">
              <TimezoneField control={form.control} name="timezone" />
              <CurrencyField control={form.control} name="currency" />
            </div>
            <FieldSeparator />
            <TargetsFields control={form.control} />
            <FieldSeparator />
            <ModulesField control={form.control} name="enabled_modules" />
            <div className="flex justify-end">
              <Button type="submit" disabled={form.formState.isSubmitting || !form.formState.isDirty}>
                {form.formState.isSubmitting ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function ThemeSettings() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const current = me.profile.theme;

  async function choose(theme: (typeof THEMES)[number]["value"]) {
    if (theme === current) return;
    const previous = current;
    setTheme(theme);
    queryClient.setQueryData(ME_KEY, { ...me, profile: { ...me.profile, theme } });
    try {
      const profile = await unwrap(api.PATCH("/api/profile", { body: { theme } }));
      queryClient.setQueryData(ME_KEY, { ...me, profile });
    } catch (err) {
      setTheme(previous);
      queryClient.setQueryData(ME_KEY, me);
      toast.error(errorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Saved to your account, so it follows you to other devices.</CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2">
          {THEMES.map(({ value, label, icon: Icon }) => {
            const selected = current === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(value)}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border text-sm font-medium transition-colors",
                  selected
                    ? "border-primary bg-accent text-accent-foreground"
                    : "hover:bg-muted",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
