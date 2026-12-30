"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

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
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, unwrap, type Me } from "@/lib/api/client";
import { applyServerErrors } from "@/lib/forms";

const schema = z.object({
  name: z.string().trim().min(1, "Tell us what to call you.").max(200),
  timezone: z.string().min(1),
  currency: z.string().regex(/^[A-Z]{3}$/),
  targets: targetsSchema,
  enabled_modules: modulesSchema.min(1, "Pick at least one area to track."),
});
type Values = z.infer<typeof schema>;

export function OnboardingForm({ me }: { me: Me }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const p = me.profile;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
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
    },
  });

  async function onSubmit(v: Values) {
    setFormError(null);
    try {
      await unwrap(
        api.PATCH("/api/profile", {
          body: {
            name: v.name,
            timezone: v.timezone,
            currency: v.currency,
            targets: targetsToApi(v.targets),
            enabled_modules: v.enabled_modules,
            onboarded: true,
          },
        }),
      );
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setFormError(applyServerErrors(form, err, TARGET_FIELD_MAP));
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
              <FieldLabel htmlFor="name">What should we call you?</FieldLabel>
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
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving…" : "Start using LifeOS"}
        </Button>
      </FieldGroup>
    </form>
  );
}
