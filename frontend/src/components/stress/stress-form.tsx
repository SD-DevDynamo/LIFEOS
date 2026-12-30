"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export type StressForm = Schemas["StressForm"];
export type StressResult = Schemas["StressOut"];

export const STRESS_KEY = ["stress"] as const;

/** One question per card, five labelled answers each. */
export function StressQuestionnaire({
  form,
  initial,
  onSaved,
}: {
  form: StressForm;
  initial?: StressResult | null;
  onSaved?: (r: StressResult) => void;
}) {
  const qc = useQueryClient();
  const [answers, setAnswers] = useState<(number | null)[]>(
    initial?.answers ?? form.questions.map(() => null),
  );
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const answered = answers.filter((a) => a !== null).length;

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/stress", {
          body: {
            kind: form.kind,
            answers: answers as number[],
            note: form.kind === "daily" ? note.trim() || null : null,
          },
        }),
      ),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: STRESS_KEY });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Saved. Thank you for checking in.");
      onSaved?.(r);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (answers.some((a) => a === null)) {
      setError(`Please answer all ${form.questions.length} questions.`);
      return;
    }
    setError(null);
    save.mutate();
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-muted-foreground">{form.prompt}</p>
      <ol className="space-y-3">
        {form.questions.map((q, i) => (
          <li key={i} className="rounded-xl border bg-background/60 p-3">
            <p id={`${form.kind}-q${i}`} className="mb-2 text-sm font-medium">
              <span className="mr-1.5 text-muted-foreground tabular-nums">{i + 1}.</span>
              {form.kind === "pss10" ? `…${q.text}` : q.text}
            </p>
            <div role="radiogroup" aria-labelledby={`${form.kind}-q${i}`} className="grid grid-cols-5 gap-1">
              {form.scale.map((label, value) => {
                const on = answers[i] === value;
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? value : x)))}
                    className={cn(
                      "min-h-11 rounded-lg border px-1 py-1.5 text-[11px] leading-tight transition-colors sm:text-xs",
                      on ? "border-mood bg-mood/15 font-medium" : "hover:bg-muted",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      {form.kind === "daily" && (
        <Field>
          <FieldLabel htmlFor="stress-note">How was your day, in your own words? (optional)</FieldLabel>
          <Textarea
            id="stress-note"
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What went well, what weighed on you…"
          />
        </Field>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {answered} of {form.questions.length} answered
        </span>
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "See my result"}
        </Button>
      </div>
    </form>
  );
}
