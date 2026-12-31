// Appels à l'API Discord, faits directement depuis le navigateur :
// les URLs de webhook ne transitent jamais par notre serveur.

import { attachmentFilename, buildPayload, needsWithComponents } from "./model";
import type { Message } from "./types";

const API = "https://discord.com/api/v10";

export type ParsedWebhook = { id: string; token: string };

export type WebhookInfo = {
  id: string;
  name: string | null;
  avatar: string | null;
  channel_id: string;
  guild_id?: string;
  application_id: string | null;
};

const WEBHOOK_RE =
  /^https?:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/(\d{15,25})\/([\w-]+)\/?(?:\?.*)?$/;

export function parseWebhookUrl(url: string): ParsedWebhook | null {
  const m = url.trim().match(WEBHOOK_RE);
  return m ? { id: m[1], token: m[2] } : null;
}

const MESSAGE_LINK_RE =
  /^https?:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/(\d+|@me)\/(\d{15,25})\/(\d{15,25})\/?$/;

export type ParsedMessageLink = { guildId?: string; channelId?: string; messageId: string };

/** Accepte un lien de message Discord ou un simple ID de message. */
export function parseMessageLink(input: string): ParsedMessageLink | null {
  const v = input.trim();
  if (/^\d{15,25}$/.test(v)) return { messageId: v };
  const m = v.match(MESSAGE_LINK_RE);
  return m ? { guildId: m[1], channelId: m[2], messageId: m[3] } : null;
}

export function messageUrl(guildId: string | undefined, channelId: string, messageId: string) {
  return `https://discord.com/channels/${guildId ?? "@me"}/${channelId}/${messageId}`;
}

export function avatarUrl(info: WebhookInfo): string {
  return info.avatar
    ? `https://cdn.discordapp.com/avatars/${info.id}/${info.avatar}.png?size=128`
    : "https://cdn.discordapp.com/embed/avatars/0.png";
}

export class DiscordError extends Error {
  status: number;
  details: string[];
  constructor(status: number, message: string, details: string[] = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Aplati la structure d'erreurs imbriquée de Discord en lignes lisibles. */
function flattenErrors(obj: unknown, path: string[] = []): string[] {
  if (!obj || typeof obj !== "object") return [];
  const out: string[] = [];
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (key === "_errors" && Array.isArray(value)) {
      for (const e of value) out.push(`${path.join(".") || "payload"} : ${(e as { message?: string }).message ?? e}`);
    } else {
      out.push(...flattenErrors(value, [...path, key]));
    }
  }
  return out;
}

async function request<T>(method: string, url: string, body?: BodyInit, json = false, retry = 1): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      body,
      headers: json ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new DiscordError(0, "network");
  }

  if (res.status === 429 && retry > 0) {
    const data = await res.json().catch(() => ({}));
    const wait = Math.min(Number(data.retry_after ?? 1), 10);
    await new Promise((r) => setTimeout(r, wait * 1000 + 100));
    return request(method, url, body, json, retry - 1);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new DiscordError(res.status, data?.message ?? res.statusText, flattenErrors(data?.errors));
  }
  return data as T;
}

function base(w: ParsedWebhook) {
  return `${API}/webhooks/${w.id}/${w.token}`;
}

function query(params: Record<string, string | boolean | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== false && v !== "") q.set(k, String(v));
  const str = q.toString();
  return str ? `?${str}` : "";
}

export function getWebhook(w: ParsedWebhook) {
  return request<WebhookInfo>("GET", base(w));
}

export type ApiMessage = { id: string; channel_id: string; [k: string]: unknown };

export function getMessage(w: ParsedWebhook, messageId: string, threadId?: string) {
  return request<ApiMessage>("GET", `${base(w)}/messages/${messageId}${query({ thread_id: threadId })}`);
}

export function deleteMessage(w: ParsedWebhook, messageId: string, threadId?: string) {
  return request<void>("DELETE", `${base(w)}/messages/${messageId}${query({ thread_id: threadId })}`);
}

function buildBody(m: Message, mode: "create" | "edit"): { body: BodyInit; json: boolean } {
  const payload = buildPayload(m, mode);
  const files = m.attachments.filter((a) => !a.existingId && a.file);
  if (!files.length) return { body: JSON.stringify(payload), json: true };
  const form = new FormData();
  form.append("payload_json", JSON.stringify(payload));
  files.forEach((a, i) => form.append(`files[${i}]`, a.file as File, attachmentFilename(a)));
  return { body: form, json: false };
}

/**
 * Envoie un message, ou le modifie si `editMessageId` est fourni.
 * `threadId` cible un fil existant (ou le fil où se trouve le message modifié).
 */
export function sendMessage(
  w: ParsedWebhook,
  m: Message,
  opts: { editMessageId?: string; threadId?: string } = {},
) {
  const mode = opts.editMessageId ? "edit" : "create";
  const { body, json } = buildBody(m, mode);
  const q = query({
    wait: mode === "create" ? true : undefined,
    thread_id: opts.threadId,
    with_components: needsWithComponents(m) ? true : undefined,
  });
  return mode === "edit"
    ? request<ApiMessage>("PATCH", `${base(w)}/messages/${opts.editMessageId}${q}`, body, json)
    : request<ApiMessage>("POST", `${base(w)}${q}`, body, json);
}
