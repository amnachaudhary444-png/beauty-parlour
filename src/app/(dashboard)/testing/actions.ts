"use server";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { actionError, type ActionResult } from "@/lib/actions";
import { executeTool } from "@/lib/ai/tools";
import { ALL_TOOLS } from "@/lib/ai/catalog";
import type { AssistantConfiguration } from "@/lib/types";

/**
 * Executes one assistant tool directly against the real booking engine, ALWAYS
 * in dry-run mode: reads are live, writes (book/reschedule/cancel) are simulated.
 */
export async function runToolTest(assistantId: string, name: string, inputJson: string): Promise<ActionResult<{ output: unknown; isError: boolean }>> {
  try {
    const ctx = await requireManager();
    const tool = z.enum(ALL_TOOLS.map((t) => t.name) as [string, ...string[]]).parse(name);
    let input: unknown;
    try {
      input = JSON.parse(inputJson || "{}");
    } catch {
      throw new Error("Input must be valid JSON");
    }
    const db = createAdminClient();
    const { data: config } = await db
      .from("assistant_configurations")
      .select("*")
      .eq("assistant_id", z.uuid().parse(assistantId))
      .eq("salon_id", ctx.salon.id)
      .single();
    if (!config) throw new Error("Assistant not found");
    const outcome = await executeTool(tool, input, {
      db, salonId: ctx.salon.id, conversationId: null, channel: "chat", dryRun: true,
      config: { ...(config as AssistantConfiguration), enabled_tools: ALL_TOOLS.map((t) => t.name) },
    });
    return { ok: true, data: { output: outcome.output, isError: outcome.isError } };
  } catch (e) {
    return actionError(e);
  }
}
