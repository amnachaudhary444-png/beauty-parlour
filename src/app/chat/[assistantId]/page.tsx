import type { Metadata } from "next";
import { Bot } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { PublicAssistant } from "./public-assistant";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(assistantId: string) {
  if (!UUID.test(assistantId)) return null;
  const db = createAdminClient();
  const { data } = await db
    .from("assistants")
    .select("id, name, is_active, chat_enabled, voice_enabled, language, salons(name, phone, address), assistant_configurations(voice_language, tts_provider, speaking_speed)")
    .eq("id", assistantId)
    .maybeSingle();
  return data as unknown as {
    id: string; name: string; is_active: boolean; chat_enabled: boolean; voice_enabled: boolean; language: string;
    salons: { name: string; phone: string | null; address: string | null } | null;
    assistant_configurations: { voice_language: string; tts_provider: "browser" | "elevenlabs" | "twilio"; speaking_speed: number } | null;
  } | null;
}

export async function generateMetadata({ params }: { params: Promise<{ assistantId: string }> }): Promise<Metadata> {
  const a = await load((await params).assistantId);
  return { title: a?.salons ? `Book at ${a.salons.name}` : "Salon assistant", robots: { index: false } };
}

export default async function PublicChatPage({ params }: { params: Promise<{ assistantId: string }> }) {
  const a = await load((await params).assistantId);
  const available = a && a.is_active && (a.chat_enabled || a.voice_enabled);
  return (
    <main className="min-h-dvh bg-gradient-to-br from-violet-50 via-white to-sky-50 px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="text-center">
          <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-6" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">{a?.salons?.name ?? "Salon assistant"}</h1>
          {a?.salons?.address && <p className="text-sm text-muted-foreground">{a.salons.address}</p>}
        </header>
        {!available ? (
          <p className="rounded-2xl border bg-white p-6 text-center text-sm text-muted-foreground">
            This booking assistant is not available right now.{a?.salons?.phone ? ` Please call us on ${a.salons.phone}.` : ""}
          </p>
        ) : (
          <PublicAssistant
            assistantId={a.id}
            name={a.name}
            chatEnabled={a.chat_enabled}
            voiceEnabled={a.voice_enabled}
            voice={{
              language: a.assistant_configurations?.voice_language ?? "en-US",
              ttsProvider: a.assistant_configurations?.tts_provider ?? "browser",
              speed: a.assistant_configurations?.speaking_speed ?? 1,
            }}
          />
        )}
        <p className="text-center text-xs text-muted-foreground">
          Conversations are recorded as text transcripts to manage your booking. Your details are used only by this salon.
        </p>
      </div>
    </main>
  );
}
