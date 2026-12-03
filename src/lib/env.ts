/**
 * Centralised, lazy access to server-side environment variables.
 * Nothing in this module may be imported from a Client Component.
 */

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export class MissingConfigError extends Error {
  constructor(public readonly variables: string[], feature: string) {
    super(`${feature} is not configured. Missing environment variable(s): ${variables.join(", ")}`);
    this.name = "MissingConfigError";
  }
}

function require(names: string[], feature: string): Record<string, string> {
  const missing = names.filter((n) => !read(n));
  if (missing.length) throw new MissingConfigError(missing, feature);
  return Object.fromEntries(names.map((n) => [n, read(n)!]));
}

export const env = {
  appUrl: () => (read("NEXT_PUBLIC_APP_URL") ?? "http://localhost:3000").replace(/\/$/, ""),

  supabase: () =>
    require(["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"], "Supabase"),
  supabaseServiceRoleKey: () =>
    require(["SUPABASE_SERVICE_ROLE_KEY"], "Supabase service role").SUPABASE_SERVICE_ROLE_KEY,

  /** Secret for HMAC signing (chat session tokens, OAuth state, voice stream tokens). */
  appSecret: () => require(["APP_SECRET"], "Application secret").APP_SECRET,
  /** 32-byte key (base64 or hex) used for AES-256-GCM encryption of OAuth tokens. */
  tokenEncryptionKey: () =>
    require(["TOKEN_ENCRYPTION_KEY"], "Token encryption").TOKEN_ENCRYPTION_KEY,

  anthropicConfigured: () => Boolean(read("ANTHROPIC_API_KEY") || read("ANTHROPIC_AUTH_TOKEN")),

  google: () =>
    require(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], "Google Calendar"),
  googleRedirectUri: () => `${env.appUrl()}/api/integrations/google/callback`,
  googleConfigured: () => Boolean(read("GOOGLE_CLIENT_ID") && read("GOOGLE_CLIENT_SECRET")),

  twilio: () => require(["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"], "Twilio"),
  twilioConfigured: () => Boolean(read("TWILIO_ACCOUNT_SID") && read("TWILIO_AUTH_TOKEN")),
  /** "media_stream" (real-time, needs VOICE_SERVER_WSS_URL + Deepgram + ElevenLabs) or "gather". */
  twilioVoiceMode: (): "media_stream" | "gather" =>
    read("TWILIO_VOICE_MODE") === "gather" ? "gather" : "media_stream",
  voiceServerWssUrl: () => read("VOICE_SERVER_WSS_URL"),

  deepgramApiKey: () => read("DEEPGRAM_API_KEY"),
  elevenLabsApiKey: () => read("ELEVENLABS_API_KEY"),
  elevenLabsDefaultVoice: () => read("ELEVENLABS_DEFAULT_VOICE_ID") ?? "21m00Tcm4TlvDq8ikWAM",

  resendApiKey: () => read("RESEND_API_KEY"),
  emailFrom: () => read("EMAIL_FROM"),

  cronSecret: () => read("CRON_SECRET"),
};
