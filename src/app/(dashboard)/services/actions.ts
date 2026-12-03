"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { actionError, zOptionalText, type ActionResult } from "@/lib/actions";

const serviceSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Name is required").max(120),
  category: zOptionalText,
  description: zOptionalText,
  price: z.coerce.number().min(0, "Price cannot be negative").max(10_000_000),
  duration_minutes: z.coerce.number().int().min(5, "Minimum 5 minutes").max(600),
  image_url: z.preprocess((v) => (v === "" ? null : v), z.url().nullable().optional()),
  is_active: z.boolean(),
  staff_ids: z.array(z.uuid()).default([]),
});

export async function saveService(input: z.input<typeof serviceSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = serviceSchema.parse(input);
    const supabase = await createClient();
    const row = {
      salon_id: ctx.salon.id, name: d.name, category: d.category ?? null, description: d.description ?? null,
      price: d.price, duration_minutes: d.duration_minutes, image_url: d.image_url ?? null, is_active: d.is_active,
    };
    let serviceId = d.id;
    if (d.id) {
      const { error } = await supabase.from("services").update(row).eq("id", d.id).eq("salon_id", ctx.salon.id);
      if (error) throw new Error(error.code === "23505" ? "A service with this name already exists." : error.message);
    } else {
      const { data, error } = await supabase.from("services").insert(row).select("id").single();
      if (error) throw new Error(error.code === "23505" ? "A service with this name already exists." : error.message);
      serviceId = data.id;
    }
    // Replace staff assignments.
    await supabase.from("staff_services").delete().eq("service_id", serviceId!);
    if (d.staff_ids.length) {
      const { error } = await supabase.from("staff_services").insert(d.staff_ids.map((staff_id) => ({ staff_id, service_id: serviceId!, salon_id: ctx.salon.id })));
      if (error) throw new Error(error.message);
    }
    revalidatePath("/services");
    return { ok: true, message: d.id ? "Service updated" : "Service created" };
  } catch (e) {
    return actionError(e);
  }
}

export async function toggleService(id: string, isActive: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("services").update({ is_active: isActive }).eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/services");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteService(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("services").delete().eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) {
      if (error.code === "23503") throw new Error("This service has appointments. Disable it instead of deleting.");
      throw new Error(error.message);
    }
    revalidatePath("/services");
    return { ok: true, message: "Service deleted" };
  } catch (e) {
    return actionError(e);
  }
}
