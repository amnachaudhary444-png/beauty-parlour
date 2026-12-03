import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";

export interface NewSalonInput {
  userId: string;
  fullName: string;
  salonName: string;
  timezone: string;
  currency: string;
  phone?: string | null;
  address?: string | null;
  email?: string | null;
  starterCatalog: boolean;
}

/** Optional starter menu the owner can edit or delete (opt-in at registration). */
const STARTER_SERVICES = [
  { name: "Haircut", category: "Hair", price: 1500, duration_minutes: 45, description: "Wash, cut and blow-dry." },
  { name: "Hair Styling", category: "Hair", price: 2500, duration_minutes: 60, description: "Blow-dry, curls or updo." },
  { name: "Hair Coloring", category: "Hair", price: 6000, duration_minutes: 120, description: "Full colour with premium products." },
  { name: "Hair Treatment", category: "Hair", price: 4500, duration_minutes: 60, description: "Keratin / protein repair treatment." },
  { name: "Facial", category: "Skin", price: 3500, duration_minutes: 60, description: "Deep-cleansing facial." },
  { name: "Makeup", category: "Makeup", price: 5000, duration_minutes: 60, description: "Party or event makeup." },
  { name: "Bridal Makeup", category: "Makeup", price: 35000, duration_minutes: 180, description: "Complete bridal look including hairstyling." },
  { name: "Manicure", category: "Nails", price: 2000, duration_minutes: 45, description: "Nail shaping, cuticle care and polish." },
  { name: "Pedicure", category: "Nails", price: 2500, duration_minutes: 60, description: "Soak, scrub, nail care and polish." },
  { name: "Spa Treatment", category: "Spa", price: 7000, duration_minutes: 90, description: "Relaxing full-body spa session." },
];

export async function createSalonForUser(input: NewSalonInput): Promise<string> {
  const db = createAdminClient();

  const { data: existing } = await db.from("profiles").select("salon_id").eq("id", input.userId).maybeSingle();
  if (existing?.salon_id) return existing.salon_id as string;

  const base = slugify(input.salonName) || "salon";
  let slug = base;
  for (let i = 0; i < 5; i++) {
    const { data } = await db.from("salons").select("id").eq("slug", slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const { data: salon, error } = await db
    .from("salons")
    .insert({
      name: input.salonName.trim(),
      slug,
      timezone: input.timezone,
      currency: input.currency.toUpperCase(),
      phone: input.phone || null,
      address: input.address || null,
      email: input.email || null,
    })
    .select("id")
    .single();
  if (error || !salon) throw new Error(`Could not create salon: ${error?.message}`);
  const salonId = salon.id as string;

  try {
    const steps = await Promise.all([
      db.from("salon_settings").insert({ salon_id: salonId }),
      db.from("profiles").upsert({ id: input.userId, salon_id: salonId, full_name: input.fullName, role: "owner" }),
    ]);
    for (const s of steps) if (s.error) throw new Error(s.error.message);

    const { data: assistant, error: aErr } = await db
      .from("assistants")
      .insert({
        salon_id: salonId,
        name: "Sana",
        role: "Virtual Receptionist",
        language: "en-ur",
        welcome_message: `Hello! Welcome to ${input.salonName.trim()}. I can help you book, reschedule or cancel an appointment, or answer questions about our services. How can I help?`,
        business_description: `${input.salonName.trim()} is a beauty salon offering hair, makeup, skin and nail services.`,
      })
      .select("id")
      .single();
    if (aErr || !assistant) throw new Error(aErr?.message ?? "assistant insert failed");
    const { error: cErr } = await db.from("assistant_configurations").insert({ assistant_id: assistant.id, salon_id: salonId });
    if (cErr) throw new Error(cErr.message);

    if (input.starterCatalog) {
      const { error: sErr } = await db.from("services").insert(STARTER_SERVICES.map((s) => ({ ...s, salon_id: salonId })));
      if (sErr) throw new Error(sErr.message);
      await db.from("knowledge_base").insert([
        {
          salon_id: salonId,
          category: "policy",
          title: "Late arrivals",
          content: "If you are more than 15 minutes late we may need to shorten or reschedule your service.",
        },
        {
          salon_id: salonId,
          category: "faq",
          title: "Payment methods",
          content: "We accept cash, debit/credit cards and bank transfer.",
        },
      ]);
    }
  } catch (e) {
    // Roll back the partially created tenant.
    await db.from("salons").delete().eq("id", salonId);
    throw e;
  }
  return salonId;
}
