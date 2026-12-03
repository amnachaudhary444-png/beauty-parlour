"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { actionError, type ActionResult } from "@/lib/actions";
import { ALL_TOOLS } from "@/lib/ai/tools";
import { SUPPORTED_MODELS } from "@/lib/ai/agent";

const text = (max: number) => z.string().trim().max(max);

export async function createAssistant(input: { name: string; language: "en" | "ur" | "en-ur" }): Promise<ActionResult<{ id: string }>> {
  let id: string;
  try {
    const ctx = await requireManager();
    const d = z.object({ name: text(60).min(1, "Name is required"), language: z.enum(["en", "ur", "en-ur"]) }).parse(input);
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("assistants")
      .insert({
        salon_id: ctx.salon.id,
        name: d.name,
        language: d.language,
        welcome_message: `Hello! Welcome to ${ctx.salon.name}. How can I help you today?`,
        business_description: `${ctx.salon.name} is a beauty salon.`,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { error: cErr } = await supabase.from("assistant_configurations").insert({ assistant_id: data.id, salon_id: ctx.salon.id });
    if (cErr) {
      await supabase.from("assistants").delete().eq("id", data.id);
      throw new Error(cErr.message);
    }
    id = data.id as string;
  } catch (e) {
    return actionError(e);
  }
  revalidatePath("/assistants");
  redirect(`/assistants/${id}`);
}

export async function deleteAssistant(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("assistants").delete().eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/assistants");
    return { ok: true, message: "Assistant deleted" };
  } catch (e) {
    return actionError(e);
  }
}

export async function setAssistantActive(id: string, isActive: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("assistants").update({ is_active: isActive }).eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/assistants");
    revalidatePath(`/assistants/${id}`);
    return { ok: true, message: isActive ? "Assistant activated" : "Assistant paused" };
  } catch (e) {
    return actionError(e);
  }
}

const personaSchema = z.object({
  name: text(60).min(1, "Name is required"),
  role: text(80).min(1),
  personality: text(1000),
  communication_style: text(1000),
  language: z.enum(["en", "ur", "en-ur"]),
  welcome_message: text(600).min(1, "Welcome message is required"),
  system_instructions: text(8000),
  business_description: text(4000),
  chat_enabled: z.boolean(),
  voice_enabled: z.boolean(),
  phone_enabled: z.boolean(),
});

export async function savePersona(id: string, input: z.input<typeof personaSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = personaSchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase.from("assistants").update(d).eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/assistants/${id}`);
    return { ok: true, message: "Persona saved" };
  } catch (e) {
    return actionError(e);
  }
}

const modelSchema = z.object({
  ai_model: z.enum(SUPPORTED_MODELS.map((m) => m.id) as [string, ...string[]]),
  effort: z.enum(["low", "medium", "high"]),
  voice_provider: z.enum(["browser", "elevenlabs"]),
  voice_id: z.preprocess((v) => (v === "" ? null : v), text(100).nullable()),
  stt_provider: z.enum(["browser", "deepgram", "twilio"]),
  tts_provider: z.enum(["browser", "elevenlabs", "twilio"]),
  speaking_speed: z.coerce.number().min(0.7).max(1.3),
  voice_language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Use a language code like en-US or ur-PK"),
});

export async function saveModelVoice(id: string, input: z.input<typeof modelSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = modelSchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase.from("assistant_configurations").update(d).eq("assistant_id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/assistants/${id}`);
    return { ok: true, message: "Model & voice settings saved" };
  } catch (e) {
    return actionError(e);
  }
}

const toolNames = ALL_TOOLS.map((t) => t.name) as [string, ...string[]];
export async function saveTools(id: string, tools: string[]): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = z.array(z.enum(toolNames)).parse(tools);
    const supabase = await createClient();
    const { error } = await supabase.from("assistant_configurations").update({ enabled_tools: [...new Set(d)] }).eq("assistant_id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/assistants/${id}`);
    return { ok: true, message: "Tools saved" };
  } catch (e) {
    return actionError(e);
  }
}

const field = z.object({ enabled: z.boolean(), required: z.boolean() });
const fieldsSchema = z.object({
  full_name: field, phone: field, email: field, service: field, preferred_date: field, preferred_time: field,
});
export async function saveDataFields(id: string, input: z.input<typeof fieldsSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = fieldsSchema.parse(input);
    // A booking cannot be made without these; they are always collected and required.
    for (const k of ["full_name", "phone", "service", "preferred_date", "preferred_time"] as const) d[k] = { enabled: true, required: true };
    if (d.email.required) d.email.enabled = true;
    const supabase = await createClient();
    const { error } = await supabase.from("assistant_configurations").update({ data_fields: d }).eq("assistant_id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/assistants/${id}`);
    return { ok: true, message: "Data collection saved" };
  } catch (e) {
    return actionError(e);
  }
}
