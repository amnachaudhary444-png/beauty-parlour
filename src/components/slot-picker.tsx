"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CalendarCheck2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export interface PickerService {
  id: string;
  name: string;
  duration_minutes: number;
}
export interface PickerStaff {
  id: string;
  full_name: string;
}
interface Slot {
  start: string;
  label: string;
  localTime: string;
  staff: { id: string; name: string }[];
}
type AvailabilityResponse =
  | { ok: true; slots: Slot[]; closed: boolean; calendarChecked: boolean; note?: string }
  | { ok: false; message: string; code?: string };

export interface SlotSelection {
  serviceId: string;
  staffId: string;
  date: string;
  slot: Slot | null;
}

export function SlotPicker({
  services,
  staff,
  initial,
  excludeAppointmentId,
  lockService = false,
  onChange,
}: {
  services: PickerService[];
  staff: PickerStaff[];
  initial?: Partial<SlotSelection>;
  excludeAppointmentId?: string;
  lockService?: boolean;
  onChange: (s: SlotSelection) => void;
}) {
  const [serviceId, setServiceId] = useState(initial?.serviceId ?? services[0]?.id ?? "");
  const [staffId, setStaffId] = useState(initial?.staffId ?? "");
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10));
  const [slot, setSlot] = useState<Slot | null>(null);
  const [data, setData] = useState<AvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!serviceId || !date) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ serviceId, date });
    if (staffId) params.set("staffId", staffId);
    if (excludeAppointmentId) params.set("exclude", excludeAppointmentId);
    setLoading(true); // eslint-disable-line react-hooks/set-state-in-effect
    setSlot(null);
    fetch(`/api/availability?${params}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((j: AvailabilityResponse) => setData(j))
      .catch((e) => {
        if (e.name !== "AbortError") setData({ ok: false, message: "Could not load availability." });
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [serviceId, staffId, date, excludeAppointmentId]);

  useEffect(() => {
    onChange({ serviceId, staffId, date, slot });
  }, [serviceId, staffId, date, slot]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Service">
          <NativeSelect value={serviceId} onChange={(e) => setServiceId(e.target.value)} disabled={lockService}>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name} · {s.duration_minutes}m</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Staff">
          <NativeSelect value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">Any available</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      <div className="min-h-24 rounded-xl border bg-muted/30 p-3">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Checking availability…</p>
        ) : !data ? null : !data.ok ? (
          <p className="flex items-start gap-2 text-sm text-rose-700"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {data.message}</p>
        ) : data.slots.length === 0 ? (
          <p className="text-sm text-muted-foreground">{data.closed ? "The salon is closed on this day." : "No open slots on this day."}</p>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>{data.slots.length} open slots</span>
              <span className="flex items-center gap-1">
                <CalendarCheck2 className="size-3.5" />
                {data.calendarChecked ? "Google Calendar checked" : "Google Calendar not connected"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.slots.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  onClick={() => setSlot(s)}
                  title={s.staff.map((x) => x.name).join(", ")}
                  className={cn(
                    "rounded-lg border bg-background px-3 py-1.5 text-sm transition hover:border-violet-400",
                    slot?.start === s.start && "border-violet-600 bg-violet-600 text-white hover:border-violet-600",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {slot && <p className="mt-2 text-xs text-muted-foreground">Available: {slot.staff.map((x) => x.name).join(", ")}</p>}
          </>
        )}
      </div>
    </div>
  );
}
