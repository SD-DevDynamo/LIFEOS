"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { ME_KEY, useMe } from "@/components/app/me-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export function AboutSettings() {
  const me = useMe();
  const qc = useQueryClient();
  const p = me.profile;
  const [gender, setGender] = useState<"male" | "female" | null>(p.gender ?? null);
  const [age, setAge] = useState(p.age != null ? String(p.age) : "");
  const [height, setHeight] = useState(p.height_cm != null ? String(Number(p.height_cm)) : "");
  const [showWeight, setShowWeight] = useState(p.show_weight);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const profile = await unwrap(
        api.PATCH("/api/profile", {
          body: {
            gender: gender ?? undefined,
            age: age ? Number(age) : undefined,
            height_cm: height ? Number(height) : undefined,
            show_weight: showWeight,
          },
        }),
      );
      qc.setQueryData(ME_KEY, { ...me, profile });
      toast.success("Saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>About you</CardTitle>
        <CardDescription>Used for Cycle care and the BMI calculator. Only you can see it.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save}>
          <FieldGroup>
            <Field>
              <FieldLabel id="settings-gender">Gender</FieldLabel>
              <div role="radiogroup" aria-labelledby="settings-gender" className="grid max-w-xs grid-cols-2 gap-2">
                {(["male", "female"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={gender === g}
                    onClick={() => setGender(g)}
                    className={cn(
                      "h-11 rounded-lg border text-sm font-medium capitalize transition-colors sm:h-9",
                      gender === g ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted",
                    )}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid max-w-sm grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="settings-age">Age</FieldLabel>
                <Input
                  id="settings-age"
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={110}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="settings-height">Height (cm)</FieldLabel>
                <Input
                  id="settings-height"
                  type="number"
                  inputMode="decimal"
                  min={50}
                  max={272}
                  step={0.5}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </Field>
            </div>
            <Field orientation="horizontal" className="min-h-11">
              <Switch id="settings-weight" checked={showWeight} onCheckedChange={setShowWeight} />
              <div>
                <FieldLabel htmlFor="settings-weight">Show my weight trend</FieldLabel>
                <FieldDescription>Off by default. The BMI calculator works either way.</FieldDescription>
              </div>
            </Field>
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
