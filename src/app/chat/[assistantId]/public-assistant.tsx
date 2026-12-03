"use client";
import { useState } from "react";
import { MessageSquare, Mic } from "lucide-react";
import { ChatPanel } from "@/components/assistant/chat-panel";
import { VoiceCall, type VoiceConfig } from "@/components/assistant/voice-call";
import { cn } from "@/lib/utils";

export function PublicAssistant({
  assistantId, name, chatEnabled, voiceEnabled, voice,
}: { assistantId: string; name: string; chatEnabled: boolean; voiceEnabled: boolean; voice: VoiceConfig }) {
  const [mode, setMode] = useState<"chat" | "voice">(chatEnabled ? "chat" : "voice");
  return (
    <div className="space-y-3">
      {chatEnabled && voiceEnabled && (
        <div className="mx-auto flex w-fit gap-1 rounded-xl bg-white p-1 shadow-sm ring-1 ring-black/5">
          {(["chat", "voice"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={cn("flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm", mode === m ? "bg-violet-600 text-white" : "text-muted-foreground")}>
              {m === "chat" ? <MessageSquare className="size-4" /> : <Mic className="size-4" />} {m === "chat" ? "Chat" : "Talk"}
            </button>
          ))}
        </div>
      )}
      {mode === "chat" ? (
        <ChatPanel startUrl="/api/chat/start" startBody={{ assistantId, channel: "chat" }} assistantName={name} className="h-[70dvh]" showRating />
      ) : (
        <VoiceCall startUrl="/api/chat/start" startBody={{ assistantId }} assistantName={name} voice={voice} />
      )}
    </div>
  );
}
