"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ruler, Scale, Trash2 } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";

import { ME_KEY, useMe } from "@/components/app/me-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { relativeDay, todayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

const WEIGHT_KEY = ["weight"] as const;
const SCALE_MIN = 15;
const SCALE_MAX = 40;

function BmiScale({ value }: { value: number }) {
  const pos = (v: number) => `${((Math.min(SCALE_MAX, Math.max(SCALE_MIN, v)) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100}%`;
  return (
    <div className="pt-6" aria-hidden>
      <div className="relative h-3 rounded-full bg-gradient-to-r from-tasks/60 via-habits/70 via-40% to-mood/70">
        <div
          className="absolute -top-6 -translate-x-1/2 rounded-md bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background tabular-nums"
          style={{ left: pos(value) }}
        >
          {value.toFixed(1)}
        </div>
        <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: pos(value) }} />
      </div>
      <div className="relative mt-1 h-4 text-[10px] text-muted-foreground">
        {[18.5, 25, 30].map((t) => (
          <span key={t} className="absolute -translate-x-1/2 tabular-nums" style={{ left: pos(t) }}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BodyPanel() {
  const me = useMe();
  const qc = useQueryClient();
  const today = todayIn(me.profile.timezone);
  const weights = useQuery({
    queryKey: WEIGHT_KEY,
    queryFn: () => unwrap(api.GET("/api/weight", { params: { query: { limit: 60 } } })),
  });
  const latest = weights.data?.[0];
  const [height, setHeight] = useState(me.profile.height_cm != null ? String(Number(me.profile.height_cm)) : "");
  const [weight, setWeight] = useState("");
  const w = weight || (latest ? String(Number(latest.weight_kg)) : "");
  const input = useDeferredValue({ h: Number(height), w: Number(w) });
  const valid = input.h >= 50 && input.h <= 272 && input.w > 0 && input.w < 1000;

  const bmi = useQuery({
    queryKey: ["bmi", input.h, input.w],
    queryFn: () => unwrap(api.GET("/api/bmi", { params: { query: { height_cm: input.h, weight_kg: input.w } } })),
    enabled: valid,
    staleTime: Infinity,
  });

  const saveHeight = useMutation({
    mutationFn: () => unwrap(api.PATCH("/api/profile", { body: { height_cm: Number(height) } })),
    onSuccess: (profile) => {
      qc.setQueryData(ME_KEY, { ...me, profile });
      toast.success("Height saved");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const saveWeight = useMutation({
    mutationFn: () => unwrap(api.POST("/api/weight", { body: { weight_kg: Number(w) } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: WEIGHT_KEY });
      setWeight("");
      toast.success("Today's weight saved");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const delWeight = useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE("/api/weight/{item_id}", { params: { path: { item_id: id } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: WEIGHT_KEY }),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const heightSaved = me.profile.height_cm != null && Number(me.profile.height_cm) === Number(height);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-health/10 to-transparent to-50%" />
        <CardHeader className="relative">
          <CardTitle>BMI calculator</CardTitle>
          <CardDescription>Body Mass Index is a rough guide only. It doesn&apos;t know about muscle, frame or health.</CardDescription>
        </CardHeader>
        <CardContent className="relative space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="bmi-height">
                <Ruler className="size-4 text-health" aria-hidden /> Height (cm)
              </FieldLabel>
              <Input
                id="bmi-height"
                type="number"
                inputMode="decimal"
                min={50}
                max={272}
                step={0.5}
                value={height}
                onChange={(e) => setHeight(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="bmi-weight">
                <Scale className="size-4 text-health" aria-hidden /> Weight (kg)
              </FieldLabel>
              <Input
                id="bmi-weight"
                type="number"
                inputMode="decimal"
                min={1}
                max={999}
                step={0.1}
                value={w}
                onChange={(e) => setWeight(e.target.value)}
              />
            </Field>
          </div>

          {!valid ? (
            <p className="text-sm text-muted-foreground">Enter your height and weight to see your BMI.</p>
          ) : bmi.data ? (
            <div className="space-y-3" aria-live="polite">
              <div>
                <p className="text-4xl font-semibold tracking-tight tabular-nums">{Number(bmi.data.bmi).toFixed(1)}</p>
                <p className="text-sm font-medium">{bmi.data.category} (WHO)</p>
              </div>
              <BmiScale value={Number(bmi.data.bmi)} />
              <p className="text-sm text-muted-foreground">
                For your height, the WHO healthy range is about{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {Number(bmi.data.healthy_min_kg)}–{Number(bmi.data.healthy_max_kg)} kg
                </span>
                .
              </p>
              {bmi.data.asian_category !== bmi.data.category && (
                <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                  For South Asian adults the WHO suggests lower cut-offs (23 and 27.5). By those, this is{" "}
                  <span className="font-medium text-foreground">{bmi.data.asian_category.toLowerCase()}</span>.
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Calculating…</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={!(Number(height) >= 50) || heightSaved || saveHeight.isPending}
              onClick={() => saveHeight.mutate()}
            >
              {heightSaved ? "Height saved" : "Save height to my profile"}
            </Button>
            <Button variant="outline" disabled={!(Number(w) > 0) || saveWeight.isPending} onClick={() => saveWeight.mutate()}>
              Save as today&apos;s weight
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weight</CardTitle>
          <CardDescription>A trend over time, nothing more.</CardDescription>
        </CardHeader>
        <CardContent>
          {!me.profile.show_weight ? (
            <p className="text-sm text-muted-foreground">
              Your weight history is hidden.{" "}
              <Link href="/settings" className="font-medium text-foreground underline underline-offset-4">
                Turn on &ldquo;Show my weight trend&rdquo;
              </Link>{" "}
              in Settings to see it here.
            </p>
          ) : weights.data && weights.data.length > 0 ? (
            <ul className="divide-y text-sm">
              {weights.data.map((x, i) => {
                const prev = weights.data[i + 1];
                const diff = prev ? Number(x.weight_kg) - Number(prev.weight_kg) : 0;
                return (
                  <li key={x.id} className="flex items-center gap-2 py-1.5">
                    <span className="flex-1">{relativeDay(x.log_date, today)}</span>
                    <span className="tabular-nums">{Number(x.weight_kg).toFixed(1)} kg</span>
                    <span className={cn("w-16 text-right text-xs tabular-nums text-muted-foreground")}>
                      {prev && diff !== 0 ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)}` : ""}
                    </span>
                    <Button variant="ghost" size="icon" aria-label="Delete this weight" onClick={() => delWeight.mutate(x.id)}>
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No weights saved yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
