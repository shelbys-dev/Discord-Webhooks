// Partage par lien : le brouillon est compressé puis placé après le « # » de l'URL.
// Le fragment n'est jamais envoyé au serveur, et l'URL du webhook n'y figure pas.

import { serializableWorkspace } from "./model";
import type { Message, Workspace } from "./types";

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([data]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function encodeShare(ws: Workspace): Promise<string> {
  const { messages } = serializableWorkspace(ws, false);
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, messages }));
  return toBase64Url(await pipe(json, new CompressionStream("deflate-raw")));
}

export async function decodeShare(data: string): Promise<Message[]> {
  const bytes = await pipe(fromBase64Url(data), new DecompressionStream("deflate-raw"));
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || !Array.isArray(parsed.messages)) throw new Error("invalid");
  return parsed.messages as Message[];
}
