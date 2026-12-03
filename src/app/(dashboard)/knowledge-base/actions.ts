"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { actionError, type ActionResult } from "@/lib/actions";

export const KB_CATEGORIES = ["salon_info", "business_hours", "address", "contact", "services", "pricing", "staff", "policy", "faq", "other"] as const;

const schema = z.object({
  id: z.uuid().optional(),
  category: z.enum(KB_CATEGORIES),
  title: z.string().trim().min(1, "Title is required").max(200),
  content: z.string().trim().min(1, "Content is required").max(20000),
  is_active: z.boolean(),
  sort_order: z.coerce.number().int().min(0).max(10000).default(0),
});

export async function saveKnowledge(input: z.input<typeof schema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = schema.parse(input);
    const supabase = await createClient();
    const row = { salon_id: ctx.salon.id, category: d.category, title: d.title, content: d.content, is_active: d.is_active, sort_order: d.sort_order };
    const { error } = d.id
      ? await supabase.from("knowledge_base").update(row).eq("id", d.id).eq("salon_id", ctx.salon.id)
      : await supabase.from("knowledge_base").insert(row);
    if (error) throw new Error(error.message);
    revalidatePath("/knowledge-base");
    return { ok: true, message: "Knowledge saved — the assistant uses it from the next message." };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteKnowledge(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("knowledge_base").delete().eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/knowledge-base");
    return { ok: true, message: "Entry deleted" };
  } catch (e) {
    return actionError(e);
  }
}
