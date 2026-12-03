import { signToken, verifyToken } from "@/lib/crypto";
import type { Channel } from "@/lib/types";

export interface ChatSessionClaims extends Record<string, unknown> {
  cid: string; // conversation id
  sid: string; // salon id
  aid: string; // assistant id
  ch: Channel;
}

const TTL_SECONDS = 60 * 60 * 6;

export const issueChatToken = (claims: ChatSessionClaims) => signToken(claims, TTL_SECONDS);
export const readChatToken = (token: string | null | undefined) => verifyToken<ChatSessionClaims>(token);
