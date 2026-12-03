"use client";
import { useEffect, useRef, useState } from "react";
import { Bot, Mic, MicOff, Phone, PhoneOff, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAssistantSession, type ToolTrace } from "./use-assistant-session";

// Minimal Web Speech API typings (not in lib.dom for all TS versions).
interface SpeechRecognitionAlternativeLike { transcript: string }
interface SpeechRecognitionResultLike { isFinal: boolean; 0: SpeechRecognitionAlternativeLike }
interface SpeechRecognitionEventLike { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }
interface SpeechRecognitionLike {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type Ctor = new () => SpeechRecognitionLike;

type Phase = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "ended";

export interface VoiceConfig {
  language: string; // BCP-47, e.g. en-US / ur-PK
  ttsProvider: "browser" | "elevenlabs" | "twilio";
  speed: number;
}

export function VoiceCall({
  startUrl, startBody, assistantName, voice, onTools, className,
}: {
  startUrl: string; startBody: Record<string, unknown>; assistantName: string; voice: VoiceConfig;
  onTools?: (t: ToolTrace[]) => void; className?: string;
}) {
  const s = useAssistantSession(startUrl, { ...startBody, channel: "voice" });
  const [phase, setPhase] = useState<Phase>("idle");
  const [mic, setMic] = useState<"unknown" | "granted" | "denied">("unknown");
  const [interim, setInterim] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tokenless = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const setP = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition)); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  useEffect(() => { onTools?.(s.tools); }, [s.tools, onTools]);
  useEffect(() => {
    if (phase === "idle" || phase === "ended") return;
    const t = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const hangUp = () => {
    setP("ended");
    recRef.current?.abort();
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    void s.end();
  };

  // Indirection so speak() and listen() can hand control back and forth.
  const listenRef = useRef<() => void>(() => undefined);

  const speak = async (text: string) => {
    if (!text) return;
    setP("speaking");
    try {
      if (voice.ttsProvider === "elevenlabs" && !tokenless.current) {
        const res = await fetch("/api/voice/tts", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: s.getToken(), text }),
        });
        if (res.ok) {
          const url = URL.createObjectURL(await res.blob());
          await new Promise<void>((resolve) => {
            const audio = new Audio(url);
            audioRef.current = audio;
            audio.onended = () => resolve();
            audio.onerror = () => resolve();
            void audio.play().catch(() => resolve());
          });
          URL.revokeObjectURL(url);
          return;
        }
        tokenless.current = true; // fall back to browser TTS for the rest of the call
      }
      await new Promise<void>((resolve) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = voice.language;
        u.rate = voice.speed;
        const match = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(voice.language.slice(0, 2).toLowerCase()));
        if (match) u.voice = match;
        u.onend = () => resolve();
        u.onerror = () => resolve();
        window.speechSynthesis.speak(u);
      });
    } finally {
      if (phaseRef.current === "speaking") listenRef.current();
    }
  };


  const listen = () => {
    if (phaseRef.current === "ended" || phaseRef.current === "idle") return;
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = voice.language;
    rec.continuous = false;
    rec.interimResults = true;
    let finalText = "";
    rec.onresult = (e) => {
      let interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) finalText += r[0].transcript;
        else interimText += r[0].transcript;
      }
      setInterim(interimText || finalText);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") { setMic("denied"); hangUp(); }
    };
    rec.onend = async () => {
      setInterim("");
      if (phaseRef.current !== "listening") return;
      if (!finalText.trim()) { listenRef.current(); return; } // silence: keep listening
      setP("thinking");
      const reply = await s.send(finalText.trim());
      if ((phaseRef.current as Phase) === "ended") return;
      if (reply) await speak(reply); else listenRef.current();
    };
    recRef.current = rec;
    setP("listening");
    try { rec.start(); } catch { /* already started */ }
  };
  useEffect(() => {
    listenRef.current = listen;
  });


  const startCall = async () => {
    setSeconds(0);
    setP("connecting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMic("granted");
    } catch {
      setMic("denied");
      setP("idle");
      return;
    }
    const welcome = await s.start();
    if (!welcome) { setP("idle"); return; }
    await speak(welcome);
  };


  useEffect(() => () => { recRef.current?.abort(); window.speechSynthesis?.cancel(); }, []);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  const inCall = phase !== "idle" && phase !== "ended";

  return (
    <div className={cn("flex flex-col gap-4 rounded-2xl border bg-white p-5", className)}>
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 px-6 py-8 text-white">
        <div className="relative">
          {(phase === "listening" || phase === "speaking") && <span className="absolute inset-0 rounded-full bg-white/40 animate-pulse-ring" />}
          <span className="relative flex size-20 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/30"><Bot className="size-9" /></span>
        </div>
        <p className="text-lg font-semibold">{assistantName}</p>
        <p className="text-sm text-white/80">
          {{ idle: "Ready to call", connecting: "Connecting…", listening: "Listening…", thinking: "Thinking…", speaking: "Speaking…", ended: "Call ended" }[phase]}
          {inCall && ` · ${mm}:${ss}`}
        </p>
        <div className="flex h-6 items-end gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className={cn("w-1.5 rounded-full bg-white/80", phase === "speaking" || phase === "listening" ? "animate-bar" : "h-1.5 opacity-40")}
              style={{ height: phase === "speaking" || phase === "listening" ? 24 : undefined, animationDelay: `${i * 0.12}s` }} />
          ))}
        </div>
        {!supported ? (
          <p className="rounded-lg bg-white/15 px-3 py-2 text-center text-sm">Voice requires a browser with speech recognition (Chrome, Edge or Safari).</p>
        ) : inCall ? (
          <Button onClick={hangUp} className="bg-rose-500 text-white hover:bg-rose-600"><PhoneOff /> End call</Button>
        ) : (
          <Button onClick={startCall} className="bg-white text-violet-700 hover:bg-white/90"><Phone /> {phase === "ended" ? "Call again" : "Start call"}</Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">{mic === "denied" ? <MicOff className="size-4 text-rose-600" /> : <Mic className={cn("size-4", mic === "granted" && "text-emerald-600")} />}
          Microphone: {mic === "unknown" ? "not requested" : mic}</span>
        <span className={cn("flex items-center gap-1", phase === "listening" && "font-medium text-emerald-700")}><span className={cn("size-2 rounded-full", phase === "listening" ? "bg-emerald-500" : "bg-slate-300")} /> Listening</span>
        <span className={cn("flex items-center gap-1", phase === "speaking" && "font-medium text-violet-700")}><Volume2 className="size-4" /> Speaking</span>
        <span>Language: {voice.language}</span>
      </div>
      {mic === "denied" && <p className="rounded-lg bg-rose-50 p-2 text-center text-sm text-rose-700">Microphone access was blocked. Allow it in your browser settings to talk to the assistant.</p>}
      {s.error && <p className="rounded-lg bg-amber-50 p-2 text-center text-xs text-amber-800">{s.error}</p>}

      <div className="max-h-72 min-h-24 space-y-2 overflow-y-auto rounded-xl bg-muted/40 p-3 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Live transcript</p>
        {s.lines.length === 0 && !interim && <p className="text-muted-foreground">The conversation will appear here.</p>}
        {s.lines.map((l) => (
          <p key={l.id} className={cn(l.role === "user" ? "text-slate-900" : l.role === "error" ? "text-rose-700" : "text-violet-800")}>
            <span className="font-medium">{l.role === "user" ? "You" : l.role === "error" ? "Error" : assistantName}:</span> {l.text}
          </p>
        ))}
        {interim && <p className="italic text-muted-foreground">You: {interim}…</p>}
      </div>
    </div>
  );
}
