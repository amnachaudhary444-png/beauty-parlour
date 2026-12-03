"use client";
import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Clock, ImagePlus, Loader2, Pencil, Plus, Scissors, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Field } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { formatMoney } from "@/lib/utils";
import type { Service, Staff } from "@/lib/types";
import { deleteService, saveService, toggleService } from "./actions";

type StaffLite = Pick<Staff, "id" | "full_name" | "color">;

export function ServicesManager({
  services, staff, links, currency, salonId, canManage,
}: {
  services: Service[]; staff: StaffLite[]; links: { staff_id: string; service_id: string }[];
  currency: string; salonId: string; canManage: boolean;
}) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const [pending, start] = useTransition();
  const staffFor = (serviceId: string) => links.filter((l) => l.service_id === serviceId).map((l) => l.staff_id);

  const grouped = useMemo(() => {
    const q = query.toLowerCase();
    const filtered = services.filter((s) => !q || s.name.toLowerCase().includes(q) || s.category?.toLowerCase().includes(q));
    const map = new Map<string, Service[]>();
    for (const s of filtered) map.set(s.category ?? "Other", [...(map.get(s.category ?? "Other") ?? []), s]);
    return [...map.entries()];
  }, [services, query]);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services" className="pl-9" />
        </div>
        {canManage && <Button variant="gradient" onClick={() => setEditing("new")}><Plus /> Add service</Button>}
      </div>

      {services.length === 0 ? (
        <EmptyState icon={<Scissors />} title="No services yet" description="Add the services your salon offers so customers and the AI can book them." />
      ) : (
        grouped.map(([category, items]) => (
          <section key={category} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{category}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((s) => (
                <Card key={s.id} className="gap-0 overflow-hidden py-0">
                  <div className="relative h-32 bg-gradient-to-br from-violet-100 via-indigo-50 to-sky-100">
                    {s.image_url ? (
                      <Image src={s.image_url} alt={s.name} fill className="object-cover" sizes="400px" unoptimized />
                    ) : (
                      <Scissors className="absolute inset-0 m-auto size-10 text-violet-300" />
                    )}
                    {!s.is_active && <Badge variant="secondary" className="absolute top-3 left-3 bg-white/90">Disabled</Badge>}
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{s.name}</p>
                        <p className="line-clamp-2 text-sm text-muted-foreground">{s.description || "No description"}</p>
                      </div>
                      <p className="shrink-0 font-semibold text-violet-700">{formatMoney(s.price, currency)}</p>
                    </div>
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock className="size-4" /> {s.duration_minutes} min</span>
                      <span>{staffFor(s.id).length ? `${staffFor(s.id).length} staff` : "All staff"}</span>
                    </div>
                    {canManage && (
                      <div className="flex items-center justify-between border-t pt-3">
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={s.is_active}
                            disabled={pending}
                            onCheckedChange={(v) => start(async () => {
                              const r = await toggleService(s.id, v);
                              if (!r.ok) toast.error(r.error);
                            })}
                          />
                          {s.is_active ? "Enabled" : "Disabled"}
                        </label>
                        <div className="flex gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => setEditing(s)} aria-label="Edit"><Pencil /></Button>
                          <Button
                            size="icon-sm" variant="ghost" aria-label="Delete" className="text-rose-600"
                            onClick={() => {
                              if (!confirm(`Delete ${s.name}?`)) return;
                              start(async () => {
                                const r = await deleteService(s.id);
                                if (r.ok) toast.success(r.message); else toast.error(r.error);
                              });
                            }}
                          ><Trash2 /></Button>
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))
      )}

      {editing && (
        <ServiceDialog
          service={editing === "new" ? null : editing}
          staff={staff}
          assigned={editing === "new" ? [] : staffFor(editing.id)}
          salonId={salonId}
          currency={currency}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function ServiceDialog({
  service, staff, assigned, salonId, currency, onClose,
}: {
  service: Service | null; staff: StaffLite[]; assigned: string[]; salonId: string; currency: string; onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState(service?.image_url ?? "");
  const [staffIds, setStaffIds] = useState<string[]>(assigned);
  const [active, setActive] = useState(service?.is_active ?? true);

  async function upload(file: File) {
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file.");
    if (file.size > 5 * 1024 * 1024) return toast.error("Image must be under 5 MB.");
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${salonId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("service-images").upload(path, file, { contentType: file.type });
      if (error) throw error;
      setImageUrl(supabase.storage.from("service-images").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      toast.error(`Upload failed: ${(e as Error).message}`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{service ? "Edit service" : "Add service"}</DialogTitle>
          <DialogDescription>Prices are in {currency}. Duration determines bookable time slots.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          action={(fd) => start(async () => {
            const r = await saveService({
              id: service?.id,
              name: String(fd.get("name") ?? ""),
              category: String(fd.get("category") ?? ""),
              description: String(fd.get("description") ?? ""),
              price: String(fd.get("price") ?? ""),
              duration_minutes: String(fd.get("duration_minutes") ?? ""),
              image_url: imageUrl,
              is_active: active,
              staff_ids: staffIds,
            });
            if (r.ok) { toast.success(r.message); onClose(); } else toast.error(r.error);
          })}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="name"><Input id="name" name="name" defaultValue={service?.name} required /></Field>
            <Field label="Category" htmlFor="category"><Input id="category" name="category" defaultValue={service?.category ?? ""} placeholder="Hair, Skin, Nails…" /></Field>
            <Field label={`Price (${currency})`} htmlFor="price"><Input id="price" name="price" type="number" min={0} step="0.01" defaultValue={service?.price} required /></Field>
            <Field label="Duration (minutes)" htmlFor="duration_minutes"><Input id="duration_minutes" name="duration_minutes" type="number" min={5} max={600} step={5} defaultValue={service?.duration_minutes ?? 30} required /></Field>
          </div>
          <Field label="Description" htmlFor="description"><Textarea id="description" name="description" defaultValue={service?.description ?? ""} rows={3} /></Field>
          <Field label="Image">
            <div className="flex items-center gap-3">
              <div className="relative size-16 overflow-hidden rounded-lg border bg-muted">
                {imageUrl ? <Image src={imageUrl} alt="" fill className="object-cover" unoptimized /> : <ImagePlus className="absolute inset-0 m-auto size-5 text-muted-foreground" />}
              </div>
              <label className="cursor-pointer">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                <span className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-muted">{uploading ? <Loader2 className="size-3 animate-spin" /> : <ImagePlus className="size-3" />} Upload</span>
              </label>
              {imageUrl && <Button type="button" variant="ghost" size="sm" onClick={() => setImageUrl("")}>Remove</Button>}
            </div>
          </Field>
          <Field label="Staff who perform this service" hint="Leave all unchecked to allow any active staff member.">
            <div className="flex flex-wrap gap-2">
              {staff.length === 0 && <p className="text-sm text-muted-foreground">No staff yet.</p>}
              {staff.map((m) => {
                const on = staffIds.includes(m.id);
                return (
                  <button type="button" key={m.id}
                    onClick={() => setStaffIds((ids) => (on ? ids.filter((x) => x !== m.id) : [...ids, m.id]))}
                    className={`rounded-full border px-3 py-1 text-sm transition ${on ? "border-violet-500 bg-violet-50 text-violet-700" : "hover:bg-muted"}`}
                  >{m.full_name}</button>
                );
              })}
            </div>
          </Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={active} onCheckedChange={setActive} /> Available for booking</label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="gradient" disabled={pending || uploading}>{pending && <Loader2 className="animate-spin" />} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
