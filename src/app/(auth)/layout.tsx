import { Sparkles, CalendarCheck, PhoneCall, MessageSquare } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-violet-700 via-indigo-700 to-blue-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 size-96 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex items-center gap-2 text-lg font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/15"><Sparkles className="size-5" /></span>
          Beauty Parlour AI
        </div>
        <div className="relative space-y-6">
          <h1 className="text-4xl font-semibold leading-tight">Your salon&apos;s AI receptionist — on chat, voice and phone.</h1>
          <ul className="space-y-3 text-white/85">
            <li className="flex items-center gap-3"><MessageSquare className="size-5" /> Answers questions from your real menu & policies</li>
            <li className="flex items-center gap-3"><CalendarCheck className="size-5" /> Books, reschedules & cancels against live availability</li>
            <li className="flex items-center gap-3"><PhoneCall className="size-5" /> Picks up phone calls with Twilio in English & Urdu</li>
          </ul>
        </div>
        <p className="relative text-sm text-white/60">Synced with Google Calendar · Powered by Claude</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12">{children}</div>
    </div>
  );
}
