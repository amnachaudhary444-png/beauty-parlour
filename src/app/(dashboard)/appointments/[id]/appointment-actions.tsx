"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, Loader2, MoreHorizontal, NotebookPen, UserX, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SlotPicker, type PickerService, type PickerStaff, type SlotSelection } from "@/components/slot-picker";
import { cancelAppointmentAction, rescheduleAppointmentAction, setAppointmentStatusAction, updateAppointmentNotesAction } from "../actions";

export function AppointmentActions({
  appointment, services, staff, active,
}: {
  appointment: { id: string; status: string; service_id: string; staff_id: string; notes: string | null; starts_at: string };
  services: PickerService[]; staff: PickerStaff[]; active: boolean;
}) {
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<"reschedule" | "cancel" | "notes" | null>(null);
  const [sel, setSel] = useState<SlotSelection | null>(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState(appointment.notes ?? "");
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(r.message ?? "Done"); setDialog(null); } else toast.error(r.error);
    });

  return (
    <>
      {active && <Button variant="outline" onClick={() => setDialog("reschedule")}><CalendarClock /> Reschedule</Button>}
      {active && <Button variant="outline" className="text-rose-600" onClick={() => setDialog("cancel")}><XCircle /> Cancel</Button>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More actions" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {appointment.status !== "completed" && appointment.status !== "cancelled" && (
            <DropdownMenuItem onSelect={() => run(() => setAppointmentStatusAction({ id: appointment.id, status: "completed" }))}><CheckCircle2 /> Mark completed</DropdownMenuItem>
          )}
          {appointment.status !== "no_show" && appointment.status !== "cancelled" && (
            <DropdownMenuItem onSelect={() => run(() => setAppointmentStatusAction({ id: appointment.id, status: "no_show" }))}><UserX /> Mark no-show</DropdownMenuItem>
          )}
          {(appointment.status === "completed" || appointment.status === "no_show") && (
            <DropdownMenuItem onSelect={() => run(() => setAppointmentStatusAction({ id: appointment.id, status: "confirmed" }))}><CheckCircle2 /> Revert to confirmed</DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setDialog("notes")}><NotebookPen /> Edit notes</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialog === "reschedule"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Reschedule appointment</DialogTitle><DialogDescription>The customer is notified and the Google Calendar event is moved.</DialogDescription></DialogHeader>
          <SlotPicker services={services} staff={staff} lockService excludeAppointmentId={appointment.id}
            initial={{ serviceId: appointment.service_id, date: appointment.starts_at.slice(0, 10) }} onChange={setSel} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Close</Button>
            <Button variant="gradient" disabled={pending || !sel?.slot} onClick={() => sel?.slot && run(() => rescheduleAppointmentAction({ id: appointment.id, start: sel.slot!.start, staff_id: sel.staffId || null }))}>
              {pending && <Loader2 className="animate-spin" />} Move appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "cancel"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Cancel appointment?</DialogTitle><DialogDescription>The slot is released, the calendar event deleted and the customer notified.</DialogDescription></DialogHeader>
          <Textarea placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Keep</Button>
            <Button variant="destructive" disabled={pending} onClick={() => run(() => cancelAppointmentAction({ id: appointment.id, reason: reason || undefined }))}>{pending && <Loader2 className="animate-spin" />} Cancel appointment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "notes"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Appointment notes</DialogTitle></DialogHeader>
          <Textarea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <DialogFooter><Button variant="gradient" disabled={pending} onClick={() => run(() => updateAppointmentNotesAction({ id: appointment.id, notes }))}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
