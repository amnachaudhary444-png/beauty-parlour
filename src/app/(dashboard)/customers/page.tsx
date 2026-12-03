import Link from "next/link";
import { Users } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/time";
import { CustomerDialogButton } from "./customer-form";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  let query = supabase
    .from("customers")
    .select("id, full_name, phone, email, created_at, appointments(starts_at, status)")
    .eq("salon_id", ctx.salon.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (q?.trim()) {
    const t = q.trim().replace(/[%,()]/g, "");
    query = query.or(`full_name.ilike.%${t}%,phone.ilike.%${t}%,email.ilike.%${t}%,phone_normalized.ilike.%${t.replace(/\D/g, "") || t}%`);
  }
  const { data } = await query;
  const rows = (data ?? []) as unknown as { id: string; full_name: string; phone: string; email: string | null; created_at: string; appointments: { starts_at: string; status: string }[] }[];

  return (
    <>
      <PageHeader title="Customers" description="Customer profiles are de-duplicated by phone number across all channels." actions={ctx.canManage ? <CustomerDialogButton /> : null} />
      <Card className="gap-0 py-0">
        <form className="border-b p-4" action="/customers"><Input name="q" defaultValue={q} placeholder="Search by name, phone or email" className="max-w-sm" /></form>
        {rows.length === 0 ? (
          <div className="p-6"><EmptyState icon={<Users />} title="No customers found" description="Customers are created automatically when they book." /></div>
        ) : (
          <Table>
            <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Total appointments</TableHead><TableHead>Last appointment</TableHead><TableHead>Customer since</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((c) => {
                const valid = c.appointments.filter((a) => a.status !== "cancelled");
                const last = [...valid].sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
                return (
                  <TableRow key={c.id}>
                    <TableCell><Link href={`/customers/${c.id}`} className="flex items-center gap-2 font-medium hover:text-primary"><Avatar name={c.full_name} />{c.full_name}</Link></TableCell>
                    <TableCell>{c.phone}</TableCell>
                    <TableCell className="text-muted-foreground">{c.email ?? "—"}</TableCell>
                    <TableCell>{valid.length}</TableCell>
                    <TableCell>{last ? formatDate(last.starts_at, ctx.salon.timezone) : "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(c.created_at, ctx.salon.timezone)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
