import twilio from "twilio";
import type { NextRequest } from "next/server";
import { env } from "@/lib/env";

/**
 * Reads a Twilio webhook (form-encoded POST) and verifies X-Twilio-Signature.
 * The signed URL is the public URL Twilio called, rebuilt from NEXT_PUBLIC_APP_URL
 * so verification also works behind proxies/load balancers.
 */
export async function readTwilioWebhook(req: NextRequest): Promise<{ ok: true; params: Record<string, string> } | { ok: false }> {
  const { TWILIO_AUTH_TOKEN } = env.twilio();
  const form = await req.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") params[k] = v;
  const signature = req.headers.get("x-twilio-signature") ?? "";
  const url = `${env.appUrl()}${req.nextUrl.pathname}${req.nextUrl.search}`;
  const valid = signature !== "" && twilio.validateRequest(TWILIO_AUTH_TOKEN, signature, url, params);
  if (!valid) {
    console.warn("[twilio] rejected webhook with invalid signature", req.nextUrl.pathname);
    return { ok: false };
  }
  return { ok: true, params };
}

export function twimlResponse(xml: string, status = 200) {
  return new Response(xml, { status, headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

export const VoiceResponse = twilio.twiml.VoiceResponse;
