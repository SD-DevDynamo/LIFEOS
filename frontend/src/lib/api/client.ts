import createClient from "openapi-fetch";

import type { components, paths } from "./schema";

export type Schemas = components["schemas"];
export type Me = Schemas["MeResponse"];
export type Profile = Schemas["ProfileOut"];

/** Browser client. Calls /api/* on this app; Next.js forwards it to FastAPI. */
export const api = createClient<paths>({ baseUrl: "", credentials: "same-origin" });

type ErrorShape = { error?: { code?: string; message?: string; fields?: Record<string, string> } };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Unwrap an openapi-fetch result: return data, or throw an ApiError carrying
 * the backend's { error: { code, message, fields } } shape.
 */
export async function unwrap<T>(
  promise: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: Awaited<typeof promise>;
  try {
    result = await promise;
  } catch {
    throw new ApiError(0, "network_error", "Can't reach LifeOS right now. Check your connection.");
  }
  const { data, error, response } = result;
  if (response.ok) return data as T;
  const body = (error ?? {}) as ErrorShape;
  throw new ApiError(
    response.status,
    body.error?.code ?? "error",
    body.error?.message ?? "Something went wrong. Please try again.",
    body.error?.fields ?? {},
  );
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return "Something went wrong. Please try again.";
}
