import { Sparkles } from "lucide-react";

export const metadata = { title: "Setup required" };

export default function SetupPage() {
  const supabaseReady = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div className="flex items-center gap-2 text-xl font-semibold">
        <span className="flex size-9 items-center justify-center rounded-xl bg-violet-600 text-white"><Sparkles className="size-5" /></span>
        Beauty Parlour AI — setup
      </div>
      {supabaseReady ? (
        <p className="rounded-lg bg-emerald-50 p-4 text-emerald-800">Supabase is configured. <a className="font-medium underline" href="/login">Continue to sign in</a>.</p>
      ) : (
        <div className="space-y-4 rounded-xl border p-6">
          <p className="font-medium">Supabase is not configured yet.</p>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Create a Supabase project and run the SQL in <code>supabase/migrations/</code> (or <code>supabase db push</code>).</li>
            <li>Copy <code>.env.example</code> to <code>.env.local</code> and set <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code>, <code>APP_SECRET</code> and <code>TOKEN_ENCRYPTION_KEY</code>.</li>
            <li>Restart the dev server.</li>
          </ol>
          <p className="text-sm text-muted-foreground">See README.md for the complete list of optional integrations (Claude, Google Calendar, Twilio, Deepgram, ElevenLabs, Resend).</p>
        </div>
      )}
    </main>
  );
}
