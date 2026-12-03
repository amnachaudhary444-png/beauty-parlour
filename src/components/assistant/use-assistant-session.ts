"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface ChatLine {
  id: string;
  role: "user" | "assistant" | "error";
  text: string;
  at: number;
}
export interface ToolTrace {
  name: string;
  ok: boolean;
  input: unknown;
  output: unknown;
}

interface StartResponse {
  conversationId: string;
  welcomeMessage: string;
  token: string;
  error?: string;
}

/**
 * Shared client state for a conversation with an assistant. `startUrl` is the
 * public /api/chat/start or the admin test endpoint; messages always go
 * through /api/chat/message with the signed session token.
 */
export function useAssistantSession(startUrl: string, startBody: Record<string, unknown>) {
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [tools, setTools] = useState<ToolTrace[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const bodyRef = useRef(startBody);
  useEffect(() => {
    bodyRef.current = startBody;
  });

  const push = (role: ChatLine["role"], text: string) =>
    setLines((l) => [...l, { id: crypto.randomUUID(), role, text, at: Date.now() }]);

  const start = useCallback(async (): Promise<string | null> => {
    setError(null);
    setLines([]);
    setTools([]);
    setBusy(true);
    try {
      const res = await fetch(startUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bodyRef.current) });
      const data = (await res.json()) as StartResponse;
      if (!res.ok) throw new Error(data.error ?? "Could not start the conversation");
      tokenRef.current = data.token;
      setConversationId(data.conversationId);
      push("assistant", data.welcomeMessage);
      return data.welcomeMessage;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [startUrl]);

  const send = useCallback(async (text: string): Promise<string | null> => {
    if (!tokenRef.current || !text.trim()) return null;
    push("user", text.trim());
    setBusy(true);
    try {
      const res = await fetch("/api/chat/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenRef.current, message: text.trim() }),
      });
      const data = (await res.json()) as { reply?: string; error?: string | null; toolCalls?: ToolTrace[] };
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      if (data.toolCalls?.length) setTools((t) => [...t, ...data.toolCalls!]);
      if (data.error) setError(data.error);
      push("assistant", data.reply ?? "");
      return data.reply ?? null;
    } catch (e) {
      push("error", (e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const end = useCallback(async (rating?: number) => {
    if (!tokenRef.current) return;
    await fetch("/api/chat/end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: tokenRef.current, rating }),
      keepalive: true,
    }).catch(() => undefined);
  }, []);

  const reset = useCallback(() => {
    tokenRef.current = null;
    setConversationId(null);
    setLines([]);
    setTools([]);
    setError(null);
  }, []);

  const getToken = useCallback(() => tokenRef.current, []);

  return { lines, tools, conversationId, busy, error, start, send, end, reset, getToken, active: Boolean(conversationId) };
}
