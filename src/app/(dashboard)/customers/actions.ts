"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { actionError, zOptionalText, type ActionResult } from "@/lib/actions";
import { normalizePhone } from "@/lib/utils";

const schema = z.object({
  id: z.uuid().optional(),
  full_name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(5).max(30),
  email: z.preprocess((v) => (v === "" ? null : v), z.email().nullable().optional()),
  notes: zOptionalText,
});

export async function saveCustomer(input: z.input<typeof schema>): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireManager();
    const d = schema.parse(input);
    const phone_normalized = normalizePhone(d.phone);
    if (!phone_normalized) throw new Error("Invalid phone number");
    const supabase = await createClient();
    const row = { salon_id: ctx.salon.id, full_name: d.full_name, phone: d.phone, phone_normalized, email: d.email ?? null, notes: d.notes ?? null };
    const res = d.id
      ? await supabase.from("customers").update(row).eq("id", d.id).eq("salon_id", ctx.salon.id).select("id").single()
      : await supabase.from("customers").insert(row).select("id").single();
    if (res.error) throw new Error(res.error.code === "23505" ? "A customer with this phone number already exists." : res.error.message);
    revalidatePath("/customers");
    revalidatePath(`/customers/${res.data.id}`);
    return { ok: true, message: "Customer saved", data: { id: res.data.id } };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteCustomer(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("customers").delete().eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.code === "23503" ? "Customers with appointment history cannot be deleted." : error.message);
    revalidatePath("/customers");
    return { ok: true, message: "Customer deleted" };
  } catch (e) {
    return actionError(e);
  }
}
