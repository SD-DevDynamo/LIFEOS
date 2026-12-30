"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/app/me-context";
import { RatingPicker } from "@/components/common/rating-picker";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError, type Schemas } from "@/lib/api/client";
import { addDays, dateOf, formatMinutes, timeIn, todayIn, zonedTime } from "@/lib/dates";
import { useSaveSleep } from "@/lib/hooks/health";

const QUALITY_LABELS = ["Very poor", "Poor", "Okay", "Good", "Great"];

/**
 * Bedtime and wake time. If bedtime is later than wake time, it was the
 * evening before, so a night across midnight just works.
 */
export function SleepForm({
  entry,
  onDone,
}: {
  entry?: Schemas["SleepOut"];
  onDone?: () => void;
}) {
  const me = useMe();
  const tz = me.profile.timezone;
  const [wakeDate, setWakeDate] = useState(entry ? entry.log_date : todayIn(tz));
  const [bed, setBed] = useState(entry ? timeIn(new Date(entry.bed_at), tz) : "23:00");
  const [wake, setWake] = useState(entry ? timeIn(new Date(entry.wake_at), tz) : "07:00");
  const [quality, setQuality] = useState<number | null>(entry?.quality ?? null);
  const [error, setError] = useState<string | null>(null);
  const save = useSaveSleep();

  const bedDate = bed > wake ? addDays(wakeDate, -1) : wakeDate;
  const bedAt = zonedTime(bedDate, bed, tz);
  const wakeAt = zonedTime(wakeDate, wake, tz);
  const minutes = Math.round((wakeAt.getTime() - bedAt.getTime()) / 60000);
  const today = todayIn(tz);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (minutes <= 0) {
      setError("Wake time must be after bedtime.");
      return;
    }
    try {
      await save.mutateAsync({
        id: entry?.id,
        bed_at: bedAt.toISOString(),
        wake_at: wakeAt.toISOString(),
        quality,
      });
      toast.success(entry ? "Sleep updated" : `Logged ${formatMinutes(minutes)} of sleep`);
      onDone?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  const bedLabel = dateOf(bedAt, tz) === wakeDate ? "same day" : "the evening before";

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor="wake-date">Morning you woke up</FieldLabel>
          <Input
            id="wake-date"
            type="date"
            value={wakeDate}
            max={today}
            onChange={(e) => e.target.value && setWakeDate(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor="bed-time">Went to bed</FieldLabel>
            <Input id="bed-time" type="time" value={bed} onChange={(e) => e.target.value && setBed(e.target.value)} />
            <FieldDescription>{bedLabel}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="wake-time">Woke up</FieldLabel>
            <Input id="wake-time" type="time" value={wake} onChange={(e) => e.target.value && setWake(e.target.value)} />
          </Field>
        </div>
        <p className="rounded-lg bg-muted px-3 py-2 text-sm" aria-live="polite">
          {minutes > 0 ? (
            <>
              That&apos;s <span className="font-medium">{formatMinutes(minutes)}</span> of sleep
              {minutes >= me.profile.targets.sleep_minutes ? ", target met." : "."}
            </>
          ) : (
            "Wake time must be after bedtime."
          )}
        </p>
        <RatingPicker
          legend="How well did you sleep? (optional)"
          labels={QUALITY_LABELS}
          value={quality}
          onChange={setQuality}
          allowClear
        />
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending ? "Saving…" : entry ? "Save changes" : "Log sleep"}
        </Button>
      </FieldGroup>
    </form>
  );
}
