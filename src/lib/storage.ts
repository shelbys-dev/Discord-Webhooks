import { defaultWorkspace, newMessage, serializableWorkspace } from "./model";
import type { Message, SavedWebhook, Workspace } from "./types";

const WS_KEY = "webhooks.workspace.v1";
const SAVED_KEY = "webhooks.saved.v1";
const LANG_KEY = "webhooks.lang";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota dépassé ou stockage désactivé */
  }
}

/** Complète un message partiel (ancienne version, import) avec les valeurs par défaut. */
export function normalizeMessage(m: Partial<Message>): Message {
  return { ...newMessage(), ...m, id: m.id || newMessage().id };
}

export function loadWorkspace(): Workspace {
  const ws = read<Workspace>(WS_KEY);
  if (!ws || !Array.isArray(ws.messages) || !ws.messages.length) return defaultWorkspace();
  return { webhookUrl: ws.webhookUrl ?? "", messages: ws.messages.map(normalizeMessage) };
}

export function saveWorkspace(ws: Workspace) {
  write(WS_KEY, serializableWorkspace(ws));
}

export function loadSavedWebhooks(): SavedWebhook[] {
  return read<SavedWebhook[]>(SAVED_KEY) ?? [];
}

export function saveSavedWebhooks(list: SavedWebhook[]) {
  write(SAVED_KEY, list);
}

export function loadLang(): string | null {
  return read<string>(LANG_KEY);
}

export function saveLang(lang: string) {
  write(LANG_KEY, lang);
}
