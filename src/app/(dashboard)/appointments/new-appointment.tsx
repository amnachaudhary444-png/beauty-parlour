"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SlotPicker, type PickerService, type PickerStaff, type SlotSelection } from "@/components/slot-picker";
import { createAppointmentAction } from "./actions";

export function NewAppointmentButton({ services, staff, autoOpen }: { services: PickerService[]; staff: PickerStaff[]; autoOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(autoOpen));
  const [sel, setSel] = useState<SlotSelection | null>(null);
  const [notify, setNotify] = useState(true);
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <>
      <Button variant="gradient" onClick={() => setOpen(true)} disabled={!services.length} title={services.length ? undefined : "Add services first"}><Plus /> New appointment</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>New appointment</DialogTitle>
            <DialogDescription>Only real open slots are shown. The booking is re-checked and synced to Google Calendar on save.</DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" action={(fd) => start(async () => {
            if (!sel?.slot) { toast.error("Choose a time slot"); return; }
            const r = await createAppointmentAction({
              service_id: sel.serviceId, staff_id: sel.staffId || null, start: sel.slot.start,
              customer_name: String(fd.get("name") ?? ""), customer_phone: String(fd.get("phone") ?? ""),
              customer_email: String(fd.get("email") ?? ""), notes: String(fd.get("notes") ?? ""), notify,
            });
            if (r.ok) { toast.success(r.message); setOpen(false); router.push(`/appointments/${r.data.id}`); }
            else toast.error(r.error);
          })}>
            <SlotPicker services={services} staff={staff} onChange={setSel} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Customer name" htmlFor="name"><Input id="name" name="name" required /></Field>
              <Field label="Phone" htmlFor="phone"><Input id="phone" name="phone" required placeholder="03001234567" /></Field>
              <Field label="Email (optional)" htmlFor="email"><Input id="email" name="email" type="email" /></Field>
            </div>
            <Field label="Notes" htmlFor="notes"><Textarea id="notes" name="notes" rows={2} /></Field>
            <label className="flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="accent-violet-600" /> Send confirmation to the customer</label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="gradient" disabled={pending || !sel?.slot}>{pending && <Loader2 className="animate-spin" />} Book appointment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
