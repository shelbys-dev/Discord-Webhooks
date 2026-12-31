import type {
  Attachment,
  Button,
  ContainerChild,
  Embed,
  Message,
  TopComponent,
  Workspace,
} from "./types";

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Copie profonde qui régénère chaque champ `id` (pour dupliquer). Les objets non simples (File) sont partagés. */
export function cloneWithNewIds<T>(value: T): T {
  if (Array.isArray(value)) return value.map(cloneWithNewIds) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = k === "id" && typeof v === "string" ? uid() : cloneWithNewIds(v);
    return out as T;
  }
  return value;
}

export const FLAG_SUPPRESS_EMBEDS = 1 << 2;
export const FLAG_SUPPRESS_NOTIFICATIONS = 1 << 12;
export const FLAG_IS_COMPONENTS_V2 = 1 << 15;

export const LIMITS = {
  content: 2000,
  embeds: 10,
  embedTotal: 6000,
  title: 256,
  description: 4096,
  fields: 25,
  fieldName: 256,
  fieldValue: 1024,
  footer: 2048,
  author: 256,
  username: 80,
  buttonsPerRow: 5,
  actionRowsClassic: 5,
  v2Components: 40,
  v2Text: 4000,
  attachments: 10,
  galleryItems: 10,
};

export function newEmbed(): Embed {
  return {
    id: uid(),
    title: "",
    url: "",
    description: "",
    color: 0x5865f2,
    timestamp: "",
    author: { name: "", url: "", icon_url: "" },
    footer: { text: "", icon_url: "" },
    image: "",
    thumbnail: "",
    fields: [],
  };
}

export function newButton(): Button {
  return { id: uid(), style: 5, label: "", emoji: "", url: "", customId: "", disabled: false };
}

export function newComponent(kind: TopComponent["kind"]): TopComponent {
  const id = uid();
  switch (kind) {
    case "actionRow":
      return { kind, id, buttons: [newButton()] };
    case "text":
      return { kind, id, content: "" };
    case "section":
      return {
        kind,
        id,
        texts: [{ id: uid(), content: "" }],
        accessory: { type: "thumbnail", thumbnail: { url: "", description: "", spoiler: false } },
      };
    case "gallery":
      return { kind, id, items: [{ id: uid(), url: "", description: "", spoiler: false }] };
    case "file":
      return { kind, id, url: "attachment://", spoiler: false };
    case "separator":
      return { kind, id, divider: true, spacing: 1 };
    case "container":
      return { kind, id, accentColor: 0x5865f2, spoiler: false, children: [] };
    case "raw":
      return { kind, id, json: "{\n  \"type\": 3\n}" };
  }
}

export function newMessage(): Message {
  return {
    id: uid(),
    messageLink: "",
    username: "",
    avatarUrl: "",
    content: "",
    componentsV2: false,
    embeds: [],
    components: [],
    attachments: [],
    threadId: "",
    threadName: "",
    appliedTags: "",
    tts: false,
    silent: false,
    suppressEmbeds: false,
    blockMentions: false,
  };
}

export function defaultWorkspace(): Workspace {
  const m = newMessage();
  m.content = "Hello **world** ! 👋";
  const e = newEmbed();
  e.title = "Mon premier embed";
  e.description = "Modifie ce message à gauche, l'aperçu se met à jour ici.";
  m.embeds.push(e);
  return { webhookUrl: "", messages: [m] };
}

/* ------------------------------------------------------------------ */
/* Construction du payload Discord                                    */
/* ------------------------------------------------------------------ */

type Json = Record<string, unknown>;

const s = (v: string) => v.trim();
const opt = (v: string) => (v.trim() ? v.trim() : undefined);

export function parseEmoji(input: string): Json | undefined {
  const v = input.trim();
  if (!v) return undefined;
  const m = v.match(/^<(a)?:(\w+):(\d+)>$/);
  if (m) return { id: m[3], name: m[2], animated: !!m[1] };
  if (/^\d{15,25}$/.test(v)) return { id: v };
  return { name: v };
}

export function emojiToString(e: { id?: string | null; name?: string | null; animated?: boolean } | undefined): string {
  if (!e) return "";
  if (e.id) return `<${e.animated ? "a" : ""}:${e.name ?? "emoji"}:${e.id}>`;
  return e.name ?? "";
}

function buildButton(b: Button): Json {
  const out: Json = { type: 2, style: b.style };
  if (s(b.label)) out.label = s(b.label);
  const emoji = parseEmoji(b.emoji);
  if (emoji) out.emoji = emoji;
  if (b.style === 5) out.url = s(b.url);
  else out.custom_id = s(b.customId) || uid().slice(0, 32);
  if (b.disabled) out.disabled = true;
  return out;
}

function buildEmbed(e: Embed): Json {
  const out: Json = {};
  if (s(e.title)) out.title = s(e.title);
  if (s(e.url)) out.url = s(e.url);
  if (s(e.description)) out.description = e.description;
  if (e.color !== null) out.color = e.color;
  if (e.timestamp) out.timestamp = new Date(e.timestamp).toISOString();
  if (s(e.author.name)) {
    out.author = { name: s(e.author.name), url: opt(e.author.url), icon_url: opt(e.author.icon_url) };
  }
  if (s(e.footer.text)) out.footer = { text: s(e.footer.text), icon_url: opt(e.footer.icon_url) };
  if (s(e.image)) out.image = { url: s(e.image) };
  if (s(e.thumbnail)) out.thumbnail = { url: s(e.thumbnail) };
  if (e.fields.length) {
    out.fields = e.fields.map((f) => ({ name: f.name, value: f.value, inline: f.inline }));
  }
  return out;
}

export function buildComponent(c: TopComponent): Json {
  switch (c.kind) {
    case "actionRow":
      return { type: 1, components: c.buttons.map(buildButton) };
    case "text":
      return { type: 10, content: c.content };
    case "section":
      return {
        type: 9,
        components: c.texts.map((t) => ({ type: 10, content: t.content })),
        accessory:
          c.accessory.type === "thumbnail"
            ? {
                type: 11,
                media: { url: s(c.accessory.thumbnail.url) },
                description: opt(c.accessory.thumbnail.description),
                spoiler: c.accessory.thumbnail.spoiler || undefined,
              }
            : buildButton(c.accessory.button),
      };
    case "gallery":
      return {
        type: 12,
        items: c.items.map((i) => ({
          media: { url: s(i.url) },
          description: opt(i.description),
          spoiler: i.spoiler || undefined,
        })),
      };
    case "file":
      return { type: 13, file: { url: s(c.url) }, spoiler: c.spoiler || undefined };
    case "separator":
      return { type: 14, divider: c.divider, spacing: c.spacing };
    case "container":
      return {
        type: 17,
        accent_color: c.accentColor ?? undefined,
        spoiler: c.spoiler || undefined,
        components: c.children.map(buildComponent),
      };
    case "raw":
      return JSON.parse(c.json) as Json;
  }
}

export function attachmentFilename(a: Attachment): string {
  const base = a.filename.replace(/^SPOILER_/, "");
  return a.spoiler ? `SPOILER_${base}` : base;
}

export type BuildMode = "create" | "edit";

/** Corps JSON (payload_json) d'un message. Les fichiers sont ajoutés à part. */
export function buildPayload(m: Message, mode: BuildMode): Json {
  const out: Json = {};
  let flags = 0;

  if (m.componentsV2) {
    flags |= FLAG_IS_COMPONENTS_V2;
    out.components = m.components.map(buildComponent);
    if (mode === "edit") {
      out.content = "";
      out.embeds = [];
    }
  } else {
    out.content = mode === "edit" ? m.content : m.content || undefined;
    out.embeds = m.embeds.map(buildEmbed);
    out.components = m.components.filter((c) => c.kind === "actionRow" || c.kind === "raw").map(buildComponent);
  }

  if (m.suppressEmbeds) flags |= FLAG_SUPPRESS_EMBEDS;
  if (m.silent && mode === "create") flags |= FLAG_SUPPRESS_NOTIFICATIONS;
  if (flags) out.flags = flags;

  if (m.blockMentions) out.allowed_mentions = { parse: [] };

  let n = 0;
  out.attachments = m.attachments.map((a) =>
    a.existingId
      ? { id: a.existingId }
      : { id: n++, filename: attachmentFilename(a), description: opt(a.description) },
  );

  if (mode === "create") {
    if (s(m.username)) out.username = s(m.username);
    if (s(m.avatarUrl)) out.avatar_url = s(m.avatarUrl);
    if (m.tts) out.tts = true;
    if (s(m.threadName)) out.thread_name = s(m.threadName);
    const tags = m.appliedTags
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tags.length) out.applied_tags = tags;
  }

  return JSON.parse(JSON.stringify(out)) as Json; // retire les undefined
}

/** Le message utilise-t-il des composants qui demandent with_components=true ? */
export function needsWithComponents(m: Message): boolean {
  return m.componentsV2 || m.components.some((c) => c.kind === "actionRow" || c.kind === "raw");
}

/* ------------------------------------------------------------------ */
/* Conversion d'un message Discord (API) vers le modèle de l'éditeur  */
/* ------------------------------------------------------------------ */

type ApiObj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function parseButton(b: ApiObj): Button {
  return {
    id: uid(),
    style: ([1, 2, 3, 4, 5].includes(b.style) ? b.style : 2) as Button["style"],
    label: b.label ?? "",
    emoji: emojiToString(b.emoji),
    url: b.url ?? "",
    customId: b.custom_id ?? "",
    disabled: !!b.disabled,
  };
}

function rawComponent(c: ApiObj): ContainerChild {
  const { id: _ignored, ...rest } = c; // eslint-disable-line @typescript-eslint/no-unused-vars
  return { kind: "raw", id: uid(), json: JSON.stringify(rest, null, 2) };
}

export function parseComponent(c: ApiObj): TopComponent {
  switch (c.type) {
    case 1:
      if ((c.components ?? []).every((b: ApiObj) => b.type === 2 && b.style !== 6)) {
        return { kind: "actionRow", id: uid(), buttons: c.components.map(parseButton) };
      }
      return rawComponent(c);
    case 10:
      return { kind: "text", id: uid(), content: c.content ?? "" };
    case 9: {
      const acc = c.accessory ?? {};
      if (acc.type === 2 && acc.style === 6) return rawComponent(c);
      return {
        kind: "section",
        id: uid(),
        texts: (c.components ?? []).map((t: ApiObj) => ({ id: uid(), content: t.content ?? "" })),
        accessory:
          acc.type === 2
            ? { type: "button", button: parseButton(acc) }
            : {
                type: "thumbnail",
                thumbnail: { url: acc.media?.url ?? "", description: acc.description ?? "", spoiler: !!acc.spoiler },
              },
      };
    }
    case 12:
      return {
        kind: "gallery",
        id: uid(),
        items: (c.items ?? []).map((i: ApiObj) => ({
          id: uid(),
          url: i.media?.url ?? "",
          description: i.description ?? "",
          spoiler: !!i.spoiler,
        })),
      };
    case 13:
      return { kind: "file", id: uid(), url: c.file?.url ?? "", spoiler: !!c.spoiler };
    case 14:
      return { kind: "separator", id: uid(), divider: c.divider !== false, spacing: c.spacing === 2 ? 2 : 1 };
    case 17:
      return {
        kind: "container",
        id: uid(),
        accentColor: c.accent_color ?? null,
        spoiler: !!c.spoiler,
        children: (c.components ?? []).map((x: ApiObj) => parseComponent(x) as ContainerChild),
      };
    default:
      return rawComponent(c);
  }
}

function parseEmbed(e: ApiObj): Embed {
  return {
    id: uid(),
    title: e.title ?? "",
    url: e.url ?? "",
    description: e.description ?? "",
    color: typeof e.color === "number" ? e.color : null,
    timestamp: e.timestamp ?? "",
    author: { name: e.author?.name ?? "", url: e.author?.url ?? "", icon_url: e.author?.icon_url ?? "" },
    footer: { text: e.footer?.text ?? "", icon_url: e.footer?.icon_url ?? "" },
    image: e.image?.url ?? "",
    thumbnail: e.thumbnail?.url ?? "",
    fields: (e.fields ?? []).map((f: ApiObj) => ({
      id: uid(),
      name: f.name ?? "",
      value: f.value ?? "",
      inline: !!f.inline,
    })),
  };
}

/** Message renvoyé par l'API Discord → modèle de l'éditeur. */
export function messageFromApi(api: ApiObj, base: Partial<Message> = {}): Message {
  const flags = api.flags ?? 0;
  const v2 = (flags & FLAG_IS_COMPONENTS_V2) !== 0;
  return {
    ...newMessage(),
    ...base,
    username: api.author?.username ?? "",
    avatarUrl:
      api.author?.avatar && api.author?.id
        ? `https://cdn.discordapp.com/avatars/${api.author.id}/${api.author.avatar}.png`
        : "",
    content: api.content ?? "",
    componentsV2: v2,
    embeds: (api.embeds ?? []).filter((e: ApiObj) => !e.type || e.type === "rich").map(parseEmbed),
    components: (api.components ?? []).map(parseComponent),
    attachments: (api.attachments ?? []).map((a: ApiObj) => ({
      id: uid(),
      existingId: a.id,
      filename: a.filename,
      description: a.description ?? "",
      spoiler: String(a.filename).startsWith("SPOILER_"),
      size: a.size ?? 0,
      contentType: a.content_type ?? "",
      url: a.url,
    })),
    suppressEmbeds: (flags & FLAG_SUPPRESS_EMBEDS) !== 0,
  };
}

/** Payload JSON brut (format API / Discohook-like) → modèle de l'éditeur. */
export function messageFromPayload(p: ApiObj): Message {
  const m = messageFromApi({ ...p, attachments: [] });
  m.username = p.username ?? "";
  m.avatarUrl = p.avatar_url ?? "";
  m.tts = !!p.tts;
  m.threadName = p.thread_name ?? "";
  m.appliedTags = (p.applied_tags ?? []).join(", ");
  m.silent = ((p.flags ?? 0) & FLAG_SUPPRESS_NOTIFICATIONS) !== 0;
  m.blockMentions = Array.isArray(p.allowed_mentions?.parse) && p.allowed_mentions.parse.length === 0;
  return m;
}

/** Copie sérialisable (sans objets File) pour localStorage et partage. */
export function serializableWorkspace(ws: Workspace, keepWebhook = true): Workspace {
  return {
    webhookUrl: keepWebhook ? ws.webhookUrl : "",
    messages: ws.messages.map((m) => ({
      ...m,
      attachments: m.attachments.filter((a) => a.existingId).map((a) => ({ ...a, file: undefined })),
    })),
  };
}

export function embedCharCount(e: Embed): number {
  return (
    e.title.length +
    e.description.length +
    e.author.name.length +
    e.footer.text.length +
    e.fields.reduce((n, f) => n + f.name.length + f.value.length, 0)
  );
}

export function countV2(components: TopComponent[]): { count: number; text: number } {
  let count = 0;
  let text = 0;
  const walk = (c: TopComponent) => {
    count++;
    if (c.kind === "text") text += c.content.length;
    if (c.kind === "actionRow") count += c.buttons.length;
    if (c.kind === "section") {
      count += c.texts.length + 1;
      text += c.texts.reduce((n, t) => n + t.content.length, 0);
    }
    if (c.kind === "container") c.children.forEach(walk);
  };
  components.forEach(walk);
  return { count, text };
}
