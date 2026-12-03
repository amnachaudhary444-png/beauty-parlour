import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env, MissingConfigError } from "@/lib/env";
import type { BookingOutcome, Channel, Conversation } from "@/lib/types";
import { errorMessage } from "@/lib/utils";
import { buildDynamicSystemPrompt, buildStableSystemPrompt, loadPromptContext } from "./prompt";
import { executeTool, toolDefinitions } from "./tools";

export const SUPPORTED_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (most capable)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (fast, capable)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (fastest, lowest cost)" },
] as const;

// Models that accept server-side refusal fallbacks (`fallbacks: "default"`).
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);
const MAX_TOOL_ITERATIONS = 8;

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  if (!env.anthropicConfigured()) throw new MissingConfigError(["ANTHROPIC_API_KEY"], "Claude AI");
  client ??= new Anthropic();
  return client;
}

export interface StartConversationInput {
  salonId: string;
  assistantId: string;
  channel: Channel;
  isTest?: boolean;
  dryRun?: boolean;
  metadata?: Record<string, unknown>;
}

export async function startConversation(db: SupabaseClient, input: StartConversationInput) {
  const { data: assistant, error } = await db
    .from("assistants")
    .select("id, salon_id, is_active, welcome_message, chat_enabled, voice_enabled, phone_enabled")
    .eq("id", input.assistantId)
    .eq("salon_id", input.salonId)
    .single();
  if (error || !assistant) throw new Error("Assistant not found");
  if (!input.isTest) {
    if (!assistant.is_active) throw new Error("This assistant is not active.");
    const enabled = { chat: assistant.chat_enabled, voice: assistant.voice_enabled, phone: assistant.phone_enabled }[input.channel];
    if (!enabled) throw new Error(`This assistant is not enabled for ${input.channel}.`);
  }
  const { data: conv, error: convError } = await db
    .from("conversations")
    .insert({
      salon_id: input.salonId,
      assistant_id: input.assistantId,
      channel: input.channel,
      is_test: input.isTest ?? false,
      dry_run: input.dryRun ?? false,
      metadata: input.metadata ?? {},
    })
    .select("id")
    .single();
  if (convError || !conv) throw new Error(`Could not start conversation: ${convError?.message}`);
  await db.from("messages").insert({
    conversation_id: conv.id,
    salon_id: input.salonId,
    role: "assistant",
    content: assistant.welcome_message,
  });
  return { conversationId: conv.id as string, welcomeMessage: assistant.welcome_message as string };
}

export interface TurnResult {
  reply: string;
  toolCalls: { name: string; input: unknown; output: unknown; isError: boolean }[];
  bookingEvents: string[];
  error?: string;
}

function textOf(content: Anthropic.Beta.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

/**
 * Runs one customer turn: appends the user message, lets Claude call tools
 * (executed against the real booking engine) until it produces a reply, and
 * persists both the API-level history and a readable transcript.
 */
export async function runAssistantTurn(
  db: SupabaseClient,
  conversationId: string,
  userText: string,
): Promise<TurnResult> {
  const { data: convRow, error } = await db.from("conversations").select("*").eq("id", conversationId).single();
  if (error || !convRow) throw new Error("Conversation not found");
  const conv = convRow as Conversation;
  if (conv.status !== "active") throw new Error("This conversation has ended.");
  if (!conv.assistant_id) throw new Error("Conversation has no assistant");

  const ctx = await loadPromptContext(db, conv.salon_id, conv.assistant_id);
  const tools = toolDefinitions(ctx.config);
  const history = (Array.isArray(conv.llm_state) ? conv.llm_state : []) as Anthropic.Beta.BetaMessageParam[];
  const messages: Anthropic.Beta.BetaMessageParam[] = [...history, { role: "user", content: userText }];

  await db.from("messages").insert({ conversation_id: conversationId, salon_id: conv.salon_id, role: "user", content: userText });

  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: "text", text: buildStableSystemPrompt(ctx, conv.channel), cache_control: { type: "ephemeral" } },
    {
      type: "text",
      text: `${buildDynamicSystemPrompt(ctx, conv.dry_run)}\nYou opened this conversation with: "${ctx.assistant.welcome_message}"`,
    },
  ];
  const model = ctx.config.ai_model || "claude-opus-5-5";
  const result: TurnResult = { reply: "", toolCalls: [], bookingEvents: [] };

  try {
    for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
      const response = await anthropic().beta.messages.create({
        model,
        max_tokens: 16000,
        system,
        tools,
        messages,
        output_config: { effort: ctx.config.effort ?? "low" },
        ...(FALLBACK_MODELS.has(model)
          ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
          : {}),
      });

      // Keep the full content (incl. thinking blocks) so the next request replays it unchanged.
      messages.push({ role: "assistant", content: response.content });

      if (response.stop_reason === "refusal") {
        result.reply = "I'm sorry, I can't help with that. Is there anything about our salon services I can help you with?";
        messages.pop();
        messages.push({ role: "assistant", content: result.reply });
        break;
      }
      if (response.stop_reason === "pause_turn") continue;

      const toolUses = response.content.filter(
        (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use",
      );
      if (toolUses.length === 0 || response.stop_reason !== "tool_use") {
        result.reply = textOf(response.content);
        break;
      }

      const toolResults: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const use of toolUses) {
        const outcome = await executeTool(use.name, use.input, {
          db,
          salonId: conv.salon_id,
          conversationId,
          channel: conv.channel,
          dryRun: conv.dry_run,
          config: ctx.config,
        });
        if (outcome.bookingEvent) result.bookingEvents.push(outcome.bookingEvent);
        result.toolCalls.push({ name: use.name, input: use.input, output: outcome.output, isError: outcome.isError });
        toolResults.push({
          type: "tool_result",
          tool_use_id: use.id,
          content: JSON.stringify(outcome.output),
          ...(outcome.isError ? { is_error: true } : {}),
        });
      }
      messages.push({ role: "user", content: toolResults });

      if (i === MAX_TOOL_ITERATIONS - 1) {
        result.reply = "Sorry, I'm having trouble completing that. Could you rephrase or try again?";
      }
    }
  } catch (e) {
    const detail =
      e instanceof Anthropic.AuthenticationError
        ? "Claude API authentication failed (check ANTHROPIC_API_KEY)."
        : e instanceof Anthropic.RateLimitError
          ? "Claude API rate limit reached."
          : e instanceof Anthropic.APIError
            ? `Claude API error ${e.status}: ${e.message}`
            : errorMessage(e);
    console.error("[assistant] turn failed:", detail);
    // Tool rows already written stay in the transcript for debugging, but the
    // API history is not advanced so the next turn starts from a valid state.
    for (const call of result.toolCalls) {
      await db.from("messages").insert({
        conversation_id: conversationId, salon_id: conv.salon_id, role: "tool", content: call.isError ? "error" : "ok",
        tool_name: call.name, tool_input: call.input, tool_output: call.output,
      });
    }
    await db.from("messages").insert({
      conversation_id: conversationId, salon_id: conv.salon_id, role: "system", content: `AI error: ${detail}`,
    });
    return {
      ...result,
      reply: "I'm sorry, I'm having a technical problem right now. Please try again in a moment or call the salon directly.",
      error: detail,
    };
  }

  if (!result.reply) result.reply = "Sorry, could you say that again?";

  const rows = [
    ...result.toolCalls.map((c) => ({
      conversation_id: conversationId,
      salon_id: conv.salon_id,
      role: "tool" as const,
      content: c.isError ? "error" : ((c.output as { ok?: boolean })?.ok === false ? "failed" : "ok"),
      tool_name: c.name,
      tool_input: c.input,
      tool_output: c.output,
    })),
    { conversation_id: conversationId, salon_id: conv.salon_id, role: "assistant" as const, content: result.reply },
  ];
  await db.from("messages").insert(rows);

  const patch: Record<string, unknown> = { llm_state: messages, last_message_at: new Date().toISOString() };
  const finalEvent = result.bookingEvents.at(-1) as BookingOutcome | undefined;
  // Successful booking events are written by the booking engine; only record failures here.
  if (finalEvent === "failed" && conv.booking_status === "none") patch.booking_status = "failed";
  await db.from("conversations").update(patch).eq("id", conversationId);

  return result;
}

export async function endConversation(
  db: SupabaseClient,
  conversationId: string,
  opts: { status?: "completed" | "abandoned" | "failed"; rating?: number | null } = {},
) {
  const { data } = await db.from("conversations").select("started_at, status").eq("id", conversationId).single();
  if (!data || data.status !== "active") return;
  const ended = new Date();
  await db
    .from("conversations")
    .update({
      status: opts.status ?? "completed",
      ended_at: ended.toISOString(),
      duration_seconds: Math.max(0, Math.round((ended.getTime() - Date.parse(data.started_at)) / 1000)),
      ...(opts.rating ? { satisfaction_rating: opts.rating } : {}),
    })
    .eq("id", conversationId);
}
