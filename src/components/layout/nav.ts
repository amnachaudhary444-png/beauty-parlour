import {
  LayoutDashboard, Bot, CalendarCheck, CalendarDays, Users, Scissors, UserCog, MessagesSquare,
  BookOpen, PhoneCall, Plug, BarChart3, Settings, FlaskConical, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/assistants", label: "AI Assistants", icon: Bot },
    ],
  },
  {
    title: "Bookings",
    items: [
      { href: "/appointments", label: "Appointments", icon: CalendarCheck },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/customers", label: "Customers", icon: Users },
      { href: "/services", label: "Services", icon: Scissors },
      { href: "/staff", label: "Staff", icon: UserCog },
    ],
  },
  {
    title: "AI Receptionist",
    items: [
      { href: "/conversations", label: "Conversations", icon: MessagesSquare },
      { href: "/knowledge-base", label: "Knowledge Base", icon: BookOpen },
      { href: "/voice-calls", label: "Voice Calls", icon: PhoneCall },
      { href: "/testing", label: "Testing Lab", icon: FlaskConical },
    ],
  },
  {
    title: "Workspace",
    items: [
      { href: "/integrations", label: "Integrations", icon: Plug },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];
