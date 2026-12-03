import { z } from "zod";
import { AuthorizationError } from "@/lib/auth";
import { MissingConfigError } from "@/lib/env";
import { errorMessage } from "@/lib/utils";

export type ActionResult<T = undefined> =
  | ({ ok: true; message?: string } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/** Normalises thrown errors from server actions into a serialisable result. */
export function actionError(e: unknown): { ok: false; error: string; fieldErrors?: Record<string, string[]> } {
  if (e instanceof z.ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of e.issues) {
      const key = issue.path.join(".") || "_";
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { ok: false, error: e.issues[0]?.message ?? "Invalid input", fieldErrors };
  }
  if (e instanceof AuthorizationError || e instanceof MissingConfigError) return { ok: false, error: e.message };
  console.error("[action]", e);
  return { ok: false, error: errorMessage(e) };
}

/** FormData → plain object (checkbox "on" → true; repeated keys → arrays). */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    const value = v === "on" ? true : v;
    if (k.endsWith("[]")) {
      const key = k.slice(0, -2);
      ((out[key] as unknown[]) ??= []).push(value);
    } else out[k] = value;
  }
  return out;
}

export const zBool = z.preprocess((v) => v === true || v === "true" || v === "on" || v === "1", z.boolean());
export const zOptionalText = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(5000).nullable().optional());
