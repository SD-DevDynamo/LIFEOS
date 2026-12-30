"use client";

import { useState } from "react";
import { toast } from "sonner";

import { RatingPicker } from "@/components/common/rating-picker";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { errorMessage, type Schemas } from "@/lib/api/client";
import { useAddMood, useUpdateMood } from "@/lib/hooks/health";

export const MOOD_LABELS = ["Very low", "Low", "Okay", "Good", "Great"];
export const ENERGY_LABELS = ["Drained", "Tired", "Steady", "Good", "Buzzing"];
export const MOOD_TAGS = ["work", "family", "friends", "study", "health", "money"] as const;
type MoodTag = (typeof MOOD_TAGS)[number];

export function MoodForm({ entry, onDone }: { entry?: Schemas["MoodOut"]; onDone?: () => void }) {
  const [mood, setMood] = useState<number | null>(entry?.mood ?? null);
  const [energy, setEnergy] = useState<number | null>(entry?.energy ?? null);
  const [tags, setTags] = useState<MoodTag[]>((entry?.tags ?? []) as MoodTag[]);
  const [note, setNote] = useState(entry?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const add = useAddMood();
  const update = useUpdateMood();
  const pending = add.isPending || update.isPending;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mood === null) {
      setError("Pick how you feel, from 1 to 5.");
      return;
    }
    setError(null);
    try {
      if (entry) {
        await update.mutateAsync({ id: entry.id, mood, energy, tags, note: note.trim() || null });
        toast.success("Check-in updated");
      } else {
        await add.mutateAsync({ mood, energy, tags, note: note.trim() || null });
        setMood(null);
        setEnergy(null);
        setTags([]);
        setNote("");
      }
      onDone?.();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <RatingPicker
          legend="How do you feel?"
          labels={MOOD_LABELS}
          value={mood}
          onChange={setMood}
          colour="data-[selected=true]:border-mood data-[selected=true]:bg-mood/15"
        />
        <RatingPicker
          legend="Energy (optional)"
          labels={ENERGY_LABELS}
          value={energy}
          onChange={setEnergy}
          allowClear
          size="compact"
        />
        <Field>
          <FieldLabel>What&apos;s it about? (optional)</FieldLabel>
          <ToggleGroup
            type="multiple"
            variant="outline"
            value={tags}
            onValueChange={(v) => setTags(v as MoodTag[])}
            className="flex flex-wrap justify-start gap-1.5"
            spacing={1}
          >
            {MOOD_TAGS.map((t) => (
              <ToggleGroupItem key={t} value={t} className="capitalize data-[state=on]:bg-accent">
                {t}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <Field>
          <FieldLabel htmlFor="mood-note">Note (optional)</FieldLabel>
          <Textarea
            id="mood-note"
            value={note}
            maxLength={2000}
            rows={3}
            onChange={(e) => setNote(e.target.value)}
            placeholder="A line or two about your day"
          />
          <FieldDescription>Only you can see this.</FieldDescription>
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : entry ? "Save changes" : "Save check-in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
