"use client";

import { useMemo } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { z } from "zod";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  CURRENCIES,
  MODULE_DESCRIPTIONS,
  MODULE_LABELS,
  MODULES,
  type ModuleKey,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

export const targetsSchema = z.object({
  sleep_hours: z.number({ error: "Enter hours." }).min(1, "At least 1 hour.").max(16, "At most 16 hours."),
  water_ml: z.number({ error: "Enter millilitres." }).int().min(250, "At least 250 ml.").max(10000),
  exercise_minutes: z.number({ error: "Enter minutes." }).int().min(5, "At least 5 minutes.").max(600),
  study_minutes: z.number({ error: "Enter minutes." }).int().min(5, "At least 5 minutes.").max(960),
});

export const modulesSchema = z.array(z.enum(MODULES));

export function targetsToApi(t: z.infer<typeof targetsSchema>) {
  return {
    sleep_minutes: Math.round(t.sleep_hours * 60),
    water_ml: t.water_ml,
    exercise_minutes: t.exercise_minutes,
    study_minutes: t.study_minutes,
  };
}

/** Map backend field names (targets.sleep_minutes) to form field names. */
export const TARGET_FIELD_MAP = {
  "targets.sleep_minutes": "targets.sleep_hours",
  "targets.water_ml": "targets.water_ml",
  "targets.exercise_minutes": "targets.exercise_minutes",
  "targets.study_minutes": "targets.study_minutes",
} as const;

function timezones(current: string): string[] {
  let list: string[] = [];
  try {
    list = Intl.supportedValuesOf("timeZone");
  } catch {
    list = [];
  }
  return list.includes(current) ? list : [current, ...list];
}

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive sm:h-9 md:text-sm dark:bg-input/30";

type NameProps<T extends FieldValues> = { control: Control<T>; name: FieldPath<T> };

export function TimezoneField<T extends FieldValues>({ control, name }: NameProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TimezoneSelect
          value={field.value as string}
          onChange={field.onChange}
          onBlur={field.onBlur}
          invalid={fieldState.invalid}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

function TimezoneSelect(props: {
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  invalid: boolean;
  error?: string;
}) {
  const zones = useMemo(() => timezones(props.value), [props.value]);
  return (
    <Field data-invalid={props.invalid}>
      <FieldLabel htmlFor="timezone">Time zone</FieldLabel>
      <select
        id="timezone"
        className={selectClass}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        onBlur={props.onBlur}
        aria-invalid={props.invalid}
      >
        {zones.map((z) => (
          <option key={z} value={z}>
            {z.replaceAll("_", " ")}
          </option>
        ))}
      </select>
      <FieldDescription>Days start and end at midnight in this time zone.</FieldDescription>
      {props.error && <FieldError>{props.error}</FieldError>}
    </Field>
  );
}

export function CurrencyField<T extends FieldValues>({ control, name }: NameProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const value = field.value as string;
        const options = (CURRENCIES as readonly string[]).includes(value)
          ? CURRENCIES
          : [value, ...CURRENCIES];
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="currency">Currency</FieldLabel>
            <select
              id="currency"
              className={selectClass}
              value={value}
              onChange={(e) => field.onChange(e.target.value)}
              onBlur={field.onBlur}
              aria-invalid={fieldState.invalid}
            >
              {options.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}

function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  unit,
  step = 1,
  colour,
}: NameProps<T> & { label: string; unit: string; step?: number; colour: string }) {
  const id = String(name).replaceAll(".", "-");
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>
            <span aria-hidden className={cn("size-2 rounded-full", colour)} />
            {label}
          </FieldLabel>
          <div className="flex items-center gap-2">
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              step={step}
              value={Number.isFinite(field.value) ? (field.value as number) : ""}
              onChange={(e) =>
                field.onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))
              }
              onBlur={field.onBlur}
              aria-invalid={fieldState.invalid}
              className="max-w-32"
            />
            <span className="text-sm text-muted-foreground">{unit}</span>
          </div>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

export function TargetsFields<T extends FieldValues>({ control }: { control: Control<T> }) {
  const n = (k: string) => `targets.${k}` as FieldPath<T>;
  return (
    <FieldSet>
      <FieldLegend>Daily targets</FieldLegend>
      <FieldDescription>Pick something realistic. You can change these any time.</FieldDescription>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <NumberField control={control} name={n("sleep_hours")} label="Sleep" unit="hours" step={0.5} colour="bg-health" />
        <NumberField control={control} name={n("water_ml")} label="Water" unit="ml" step={250} colour="bg-health" />
        <NumberField control={control} name={n("exercise_minutes")} label="Exercise" unit="minutes" step={5} colour="bg-health" />
        <NumberField control={control} name={n("study_minutes")} label="Study" unit="minutes" step={15} colour="bg-study" />
      </FieldGroup>
    </FieldSet>
  );
}

const MODULE_COLOURS: Record<ModuleKey, string> = {
  health: "bg-health",
  money: "bg-money",
  tasks: "bg-tasks",
  study: "bg-study",
  habits: "bg-habits",
  mood: "bg-mood",
  goals: "bg-goals",
  gym: "bg-gym",
  cycle: "bg-cycle",
  diary: "bg-diary",
  library: "bg-library",
};

export function ModulesField<T extends FieldValues>({ control, name }: NameProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const value = (field.value ?? []) as ModuleKey[];
        const toggle = (m: ModuleKey, on: boolean) =>
          field.onChange(on ? MODULES.filter((x) => x === m || value.includes(x)) : value.filter((x) => x !== m));
        return (
          <FieldSet data-invalid={fieldState.invalid}>
            <FieldLegend>What do you want to track?</FieldLegend>
            <FieldDescription>Turned-off areas are hidden. Nothing is deleted.</FieldDescription>
            <FieldGroup className="grid gap-2 sm:grid-cols-2">
              {MODULES.map((m) => (
                <Field
                  key={m}
                  orientation="horizontal"
                  className="min-h-11 rounded-lg border px-3 py-2.5 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-accent/40"
                >
                  <Checkbox
                    id={`module-${m}`}
                    checked={value.includes(m)}
                    onCheckedChange={(v) => toggle(m, v === true)}
                  />
                  <FieldContent>
                    <FieldLabel htmlFor={`module-${m}`}>
                      <span aria-hidden className={cn("size-2 rounded-full", MODULE_COLOURS[m])} />
                      {MODULE_LABELS[m]}
                    </FieldLabel>
                    <FieldDescription className="text-xs">{MODULE_DESCRIPTIONS[m]}</FieldDescription>
                  </FieldContent>
                </Field>
              ))}
            </FieldGroup>
            <FieldError errors={[fieldState.error]} />
          </FieldSet>
        );
      }}
    />
  );
}
