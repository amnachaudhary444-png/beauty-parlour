/**
 * Real-time phone voice server for Twilio Media Streams.
 *
 *   Caller ⇄ Twilio ⇄ (WebSocket, 8 kHz μ-law) ⇄ this server
 *                                   ├─ Deepgram streaming speech-to-text
 *                                   ├─ Claude assistant turn (same booking engine as chat)
 *                                   └─ ElevenLabs text-to-speech (ulaw_8000) → back to Twilio
 *
 * Twilio connects here because /api/twilio/voice answers with
 * <Connect><Stream url=VOICE_SERVER_WSS_URL> and a signed session token
 * (<Parameter name="token">). Connections without a valid token are dropped.
 *
 * Run: npm run voice-server   (needs the same env vars as the web app, plus
 * DEEPGRAM_API_KEY and ELEVENLABS_API_KEY). Expose it over TLS (wss://).
 */
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import WebSocket, { WebSocketServer } from "ws";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);

// Imported after env loading so module-level reads see the variables.
const { createAdminClient } = await import("@/lib/supabase/admin");
const { runAssistantTurn } = await import("@/lib/ai/agent");
const { readCallToken, applyCallStatus } = await import("@/lib/twilio/call");
const { elevenLabsTts } = await import("@/lib/voice/tts");
const { env } = await import("@/lib/env");

const PORT = Number(process.env.VOICE_SERVER_PORT ?? process.env.PORT ?? 8081);
const CHUNK = 3200; // 400 ms of 8 kHz μ-law per media frame

interface TwilioMessage {
  event: "connected" | "start" | "media" | "mark" | "stop";
  streamSid?: string;
  start?: { streamSid: string; callSid: string; customParameters?: Record<string, string> };
  media?: { payload: string; track?: string };
  mark?: { name: string };
}

function log(callSid: string | undefined, ...args: unknown[]) {
  console.log(`[voice ${callSid?.slice(-6) ?? "------"}]`, ...args);
}

function deepgramUrl(voiceLanguage: string): string {
  const params = new URLSearchParams({
    model: process.env.DEEPGRAM_MODEL ?? "nova-3",
    language: process.env.DEEPGRAM_LANGUAGE ?? voiceLanguage,
    encoding: "mulaw",
    sample_rate: "8000",
    channels: "1",
    interim_results: "true",
    smart_format: "true",
    endpointing: "350",
    utterance_end_ms: "1200",
    vad_events: "true",
  });
  return `wss://api.deepgram.com/v1/listen?${params}`;
}

class CallHandler {
  private streamSid = "";
  private callSid = "";
  private session: ReturnType<typeof readCallToken> = null;
  private dg: WebSocket | null = null;
  private dgKeepAlive: NodeJS.Timeout | null = null;
  private voice = { id: null as string | null, language: "en-US", speed: 1 };
  private finalParts: string[] = [];
  private pending: string[] = [];
  private busy = false;
  private speaking = false;
  private speechGen = 0;
  private startedAt = Date.now();
  private closed = false;
  private db = createAdminClient();

  constructor(private readonly ws: WebSocket) {
    ws.on("message", (raw) => this.onTwilio(raw.toString()).catch((e) => log(this.callSid, "error", e)));
    ws.on("close", () => this.shutdown("socket closed"));
    ws.on("error", (e) => log(this.callSid, "socket error", e.message));
  }

  private async onTwilio(raw: string) {
    const msg = JSON.parse(raw) as TwilioMessage;
    switch (msg.event) {
      case "start":
        return this.onStart(msg);
      case "media":
        if (this.dg?.readyState === WebSocket.OPEN && msg.media?.payload) this.dg.send(Buffer.from(msg.media.payload, "base64"));
        return;
      case "mark":
        if (msg.mark?.name === `reply-${this.speechGen}`) this.speaking = false;
        return;
      case "stop":
        return this.shutdown("stream stopped");
    }
  }

  private async onStart(msg: TwilioMessage) {
    this.streamSid = msg.start!.streamSid;
    this.callSid = msg.start!.callSid;
    this.session = readCallToken(msg.start!.customParameters?.token);
    if (!this.session || this.session.call !== this.callSid) {
      log(this.callSid, "rejected: invalid or mismatched session token");
      this.ws.close(1008, "invalid token");
      return;
    }
    const { data } = await this.db
      .from("conversations")
      .select("assistants(assistant_configurations(voice_id, voice_language, speaking_speed)), messages(content, role, created_at)")
      .eq("id", this.session.cid)
      .single();
    const row = data as unknown as {
      assistants: { assistant_configurations: { voice_id: string | null; voice_language: string; speaking_speed: number } | null } | null;
      messages: { content: string; role: string; created_at: string }[];
    } | null;
    const cfg = row?.assistants?.assistant_configurations;
    if (cfg) this.voice = { id: cfg.voice_id, language: cfg.voice_language, speed: cfg.speaking_speed };
    const welcome = row?.messages
      ?.filter((m) => m.role === "assistant")
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0]?.content;

    this.connectDeepgram();
    log(this.callSid, "stream started", this.voice.language);
    if (welcome) await this.speak(welcome);
  }

  private connectDeepgram() {
    const key = env.deepgramApiKey();
    if (!key) {
      log(this.callSid, "DEEPGRAM_API_KEY missing");
      void this.speak("Sorry, our phone assistant is not fully configured. Please call back later.");
      return;
    }
    const dg = new WebSocket(deepgramUrl(this.voice.language), { headers: { Authorization: `Token ${key}` } });
    this.dg = dg;
    dg.on("open", () => {
      this.dgKeepAlive = setInterval(() => dg.readyState === WebSocket.OPEN && dg.send(JSON.stringify({ type: "KeepAlive" })), 8000);
    });
    dg.on("message", (raw) => this.onDeepgram(raw.toString()));
    dg.on("unexpected-response", (_req, res) => log(this.callSid, "Deepgram refused connection", res.statusCode));
    dg.on("error", (e) => log(this.callSid, "Deepgram error", e.message));
    dg.on("close", () => this.dgKeepAlive && clearInterval(this.dgKeepAlive));
  }

  private onDeepgram(raw: string) {
    const msg = JSON.parse(raw) as {
      type: string;
      is_final?: boolean;
      speech_final?: boolean;
      channel?: { alternatives: { transcript: string }[] };
    };
    if (msg.type === "Results") {
      const text = msg.channel?.alternatives[0]?.transcript?.trim() ?? "";
      // Barge-in: the caller started talking over the assistant.
      if (text && this.speaking && text.split(/\s+/).length >= 2) this.interrupt();
      if (msg.is_final && text) this.finalParts.push(text);
      if (msg.speech_final) this.flushUtterance();
    } else if (msg.type === "UtteranceEnd") {
      this.flushUtterance();
    }
  }

  private interrupt() {
    this.speaking = false;
    this.speechGen++;
    this.sendTwilio({ event: "clear", streamSid: this.streamSid });
  }

  private flushUtterance() {
    const text = this.finalParts.join(" ").trim();
    this.finalParts = [];
    if (!text) return;
    this.pending.push(text);
    void this.processQueue();
  }

  private async processQueue() {
    if (this.busy || this.closed || !this.session) return;
    this.busy = true;
    try {
      while (this.pending.length && !this.closed) {
        const text = this.pending.splice(0).join(" ");
        log(this.callSid, "caller:", text);
        const result = await runAssistantTurn(this.db, this.session.cid, text);
        // If the caller kept talking while we thought, answer the combined input instead.
        if (this.pending.length) continue;
        log(this.callSid, "assistant:", result.reply);
        await this.speak(result.reply);
      }
    } catch (e) {
      log(this.callSid, "turn failed", e);
      await this.speak("Sorry, I'm having a technical problem. Please call back in a few minutes.");
    } finally {
      this.busy = false;
    }
  }

  private async speak(text: string) {
    if (this.closed || !text) return;
    const gen = ++this.speechGen;
    let audio: Buffer;
    try {
      audio = await elevenLabsTts(text, { voiceId: this.voice.id, format: "ulaw_8000", speed: this.voice.speed });
    } catch (e) {
      log(this.callSid, "TTS failed", e);
      return;
    }
    if (gen !== this.speechGen || this.closed) return; // interrupted while synthesising
    this.speaking = true;
    for (let i = 0; i < audio.length; i += CHUNK) {
      this.sendTwilio({ event: "media", streamSid: this.streamSid, media: { payload: audio.subarray(i, i + CHUNK).toString("base64") } });
    }
    this.sendTwilio({ event: "mark", streamSid: this.streamSid, mark: { name: `reply-${gen}` } });
  }

  private sendTwilio(msg: object) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private async shutdown(reason: string) {
    if (this.closed) return;
    this.closed = true;
    if (this.dgKeepAlive) clearInterval(this.dgKeepAlive);
    if (this.dg?.readyState === WebSocket.OPEN) this.dg.send(JSON.stringify({ type: "CloseStream" }));
    this.dg?.close();
    log(this.callSid, "ended:", reason);
    // Twilio's status callback also does this; whichever arrives first wins (idempotent).
    if (this.session) {
      await applyCallStatus(this.db, this.callSid, "completed", Math.round((Date.now() - this.startedAt) / 1000)).catch(() => undefined);
    }
  }
}

const server = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, deepgram: Boolean(env.deepgramApiKey()), elevenlabs: Boolean(env.elevenLabsApiKey()) }));
    return;
  }
  res.writeHead(404).end();
});
const wss = new WebSocketServer({ server });
wss.on("connection", (ws) => new CallHandler(ws));
server.listen(PORT, () => console.log(`[voice] Twilio media stream server listening on :${PORT}`));
