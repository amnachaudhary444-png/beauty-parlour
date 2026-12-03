"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, LogOut, Menu, Search, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/misc";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Brand, SidebarNav } from "./sidebar";

export interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  at: string;
  success: boolean;
  href?: string;
}

export function Topbar({
  salonName,
  userName,
  email,
  role,
  activity,
}: {
  salonName: string;
  userName: string;
  email: string | null;
  role: string;
  activity: ActivityItem[];
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [seen, setSeen] = useState<string | null>(null);
  const latest = activity[0]?.at ?? null;
  const unread = latest !== null && latest !== seen ? activity.filter((a) => !seen || a.at > seen).length : 0;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur md:px-6">
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation"><Menu /></Button>
        </SheetTrigger>
        <SheetContent className="flex flex-col">
          <Brand salonName={salonName} />
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <form
        className="relative max-w-md flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers, bookings (BK-…), services" className="h-10 rounded-xl bg-muted/60 pl-9" />
      </form>

      <div className="ml-auto flex items-center gap-2">
        <Popover onOpenChange={(open) => open && setSeen(latest)}>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
              <Bell />
              {unread > 0 && (
                <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-semibold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-96 p-0">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="font-semibold">Notifications</p>
              <Link href="/analytics" className="text-xs text-primary">Activity log</Link>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {activity.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No booking activity yet.</p>
              ) : (
                activity.map((a) => (
                  <Link key={a.id} href={a.href ?? "/appointments"} className="flex gap-3 border-b px-4 py-3 last:border-0 hover:bg-muted/50">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${a.success ? "bg-emerald-500" : "bg-rose-500"}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.detail}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{new Date(a.at).toLocaleString()}</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-muted">
              <Avatar name={userName} />
              <div className="hidden text-left md:block">
                <p className="text-sm font-medium leading-tight">{userName}</p>
                <p className="text-xs capitalize text-muted-foreground">{role}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link href="/settings"><Settings /> Settings</Link></DropdownMenuItem>
            <DropdownMenuItem asChild>
              <form action="/auth/signout" method="post" className="w-full">
                <button type="submit" className="flex w-full items-center gap-2"><LogOut className="size-4" /> Sign out</button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
