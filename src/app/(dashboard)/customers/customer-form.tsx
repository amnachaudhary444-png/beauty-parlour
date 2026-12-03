"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Customer } from "@/lib/types";
import { deleteCustomer, saveCustomer } from "./actions";

export function CustomerDialogButton({ customer, canDelete }: { customer?: Customer; canDelete?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      {customer ? (
        <Button variant="outline" onClick={() => setOpen(true)}><Pencil /> Edit</Button>
      ) : (
        <Button variant="gradient" onClick={() => setOpen(true)}><Plus /> Add customer</Button>
      )}
      {customer && canDelete && (
        <Button variant="outline" className="text-rose-600" disabled={pending} onClick={() => {
          if (!confirm("Delete this customer?")) return;
          start(async () => { const r = await deleteCustomer(customer.id); if (r.ok) { toast.success(r.message); router.push("/customers"); } else toast.error(r.error); });
        }}><Trash2 /> Delete</Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{customer ? "Edit customer" : "Add customer"}</DialogTitle></DialogHeader>
          <form className="grid gap-3" action={(fd) => start(async () => {
            const r = await saveCustomer({ id: customer?.id, full_name: String(fd.get("full_name")), phone: String(fd.get("phone")), email: String(fd.get("email") ?? ""), notes: String(fd.get("notes") ?? "") });
            if (r.ok) { toast.success(r.message); setOpen(false); if (!customer) router.push(`/customers/${r.data.id}`); else router.refresh(); } else toast.error(r.error);
          })}>
            <Field label="Full name" htmlFor="full_name"><Input id="full_name" name="full_name" defaultValue={customer?.full_name} required /></Field>
            <Field label="Phone" htmlFor="phone" hint="Used to recognise returning customers — must be unique."><Input id="phone" name="phone" defaultValue={customer?.phone} required /></Field>
            <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" defaultValue={customer?.email ?? ""} /></Field>
            <Field label="Notes" htmlFor="notes" hint="Preferences, allergies, favourite stylist…"><Textarea id="notes" name="notes" defaultValue={customer?.notes ?? ""} rows={3} /></Field>
            <DialogFooter><Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
