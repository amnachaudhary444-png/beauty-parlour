import twilio from "twilio";

type Say = Parameters<InstanceType<typeof twilio.twiml.VoiceResponse>["say"]>[0];
type GatherAttrs = Parameters<InstanceType<typeof twilio.twiml.VoiceResponse>["gather"]>[0];

/**
 * Twilio's built-in <Say> voices do not cover Urdu, so gather mode speaks with
 * an English (India) voice for Urdu salons; use Media Streams + ElevenLabs for
 * natural Urdu speech. Speech recognition still uses the configured language.
 */
export function sayAttrs(voiceLanguage: string): Say {
  const lang = voiceLanguage.startsWith("en") ? voiceLanguage : "en-IN";
  return { language: lang } as Say;
}
export function gatherAttrs(voiceLanguage: string, action: string): GatherAttrs {
  return {
    input: ["speech"],
    action,
    method: "POST",
    language: voiceLanguage,
    speechTimeout: "auto",
    speechModel: "phone_call",
    actionOnEmptyResult: true,
    timeout: 6,
  } as GatherAttrs;
}
