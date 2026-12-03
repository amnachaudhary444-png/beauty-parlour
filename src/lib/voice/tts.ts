import { env } from "@/lib/env";

export type TtsFormat = "mp3_44100_128" | "ulaw_8000";

/** ElevenLabs text-to-speech. Returns raw audio bytes in the requested format. */
export async function elevenLabsTts(text: string, opts: { voiceId?: string | null; format: TtsFormat; speed?: number }): Promise<Buffer> {
  const key = env.elevenLabsApiKey();
  if (!key) throw new Error("ELEVENLABS_API_KEY is not configured");
  const voiceId = opts.voiceId || env.elevenLabsDefaultVoice();
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${opts.format}`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/*" },
      body: JSON.stringify({
        text,
        model_id: "eleven_flash_v2_5", // low-latency multilingual model (supports Urdu)
        voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: Math.min(1.2, Math.max(0.7, opts.speed ?? 1)) },
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs TTS failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}
