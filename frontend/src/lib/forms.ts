import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

import { ApiError } from "@/lib/api/client";

/**
 * Show the backend's field errors on the matching inputs. Returns the message
 * to show above the form when the error isn't tied to a field.
 */
export function applyServerErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  err: unknown,
  fieldMap: Partial<Record<string, Path<T>>> = {},
): string | null {
  if (!(err instanceof ApiError)) return "Something went wrong. Please try again.";
  const names = Object.keys(form.getValues());
  let placed = false;
  for (const [key, message] of Object.entries(err.fields)) {
    const name = fieldMap[key] ?? (names.includes(key) ? (key as Path<T>) : undefined);
    if (name) {
      form.setError(name, { type: "server", message }, { shouldFocus: !placed });
      placed = true;
    }
  }
  return placed && err.code === "validation_error" ? null : err.message;
}

export const passwordRules = { min: 10, max: 128 };
