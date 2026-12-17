"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import { avatarUrl, type WebhookInfo } from "@/lib/discord";
import { useI18n } from "@/lib/i18n";
import { Markdown, parseInline } from "@/lib/markdown";
import { attachmentFilename, parseEmoji } from "@/lib/model";
import type { Attachment, Button, Embed, EmbedField, Message, TopComponent } from "@/lib/types";
import { formatSize } from "./FilesEditor";
import { Icon, hex } from "./ui";

type Resolve = (url: string) => string;

/** Associe chaque pièce jointe à une URL affichable (URL d'objet pour les fichiers locaux). */
function useAttachmentUrls(attachments: Attachment[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const created: string[] = [];
    const map: Record<string, string> = {};
    for (const a of attachments) {
      if (a.file) {
        const u = URL.createObjectURL(a.file);
        created.push(u);
        map[a.id] = u;
      } else if (a.url) {
        map[a.id] = a.url;
      }
    }
    setUrls(map); // eslint-disable-line react-hooks/set-state-in-effect
    return () => created.forEach((u) => URL.revokeObjectURL(u));
  }, [attachments]);
  return urls;
}

const isImage = (a: Attachment) => /^image\//.test(a.contentType) || /\.(png|jpe?g|gif|webp|avif)$/i.test(a.filename);
const isVideo = (a: Attachment) => /^video\//.test(a.contentType) || /\.(mp4|webm|mov)$/i.test(a.filename);

function Emoji({ value }: { value: string }) {
  const e = parseEmoji(value);
  if (!e) return null;
  if (e.id) return <img className="md-emoji" alt="" src={`https://cdn.discordapp.com/emojis/${e.id}.webp?size=48`} />;
  return <span>{String(e.name)}</span>;
}

function PreviewButton({ b }: { b: Button }) {
  const cls = `dc-button style-${b.style}${b.disabled ? " disabled" : ""}`;
  const inner = (
    <>
      {b.emoji && <Emoji value={b.emoji} />}
      {b.label && <span>{b.label}</span>}
      {b.style === 5 && <Icon name="external" size={14} />}
    </>
  );
  return b.style === 5 && b.url && !b.disabled ? (
    <a className={cls} href={/^https?:\/\//.test(b.url) ? b.url : undefined} target="_blank" rel="noreferrer noopener">
      {inner}
    </a>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

function fieldRows(fields: EmbedField[], hasThumb: boolean): EmbedField[][] {
  const max = hasThumb ? 2 : 3;
  const rows: EmbedField[][] = [];
  let cur: EmbedField[] = [];
  for (const f of fields) {
    if (!f.inline) {
      if (cur.length) rows.push(cur);
      rows.push([f]);
      cur = [];
    } else {
      cur.push(f);
      if (cur.length === max) {
        rows.push(cur);
        cur = [];
      }
    }
  }
  if (cur.length) rows.push(cur);
  return rows;
}

function EmbedPreview({ embed, resolve, lang }: { embed: Embed; resolve: Resolve; lang: string }) {
  const thumb = embed.thumbnail.trim() ? resolve(embed.thumbnail.trim()) : "";
  const image = embed.image.trim() ? resolve(embed.image.trim()) : "";
  const ts = embed.timestamp ? new Date(embed.timestamp) : null;
  const tsText = ts && !Number.isNaN(ts.getTime())
    ? ts.toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { dateStyle: "short", timeStyle: "short" })
    : "";
  const ctx = { lang, allowHeadings: false, key: 0 };

  return (
    <div className="dc-embed" style={{ borderLeftColor: embed.color === null ? "#1e1f22" : hex(embed.color) }}>
      <div className={`dc-embed-grid${thumb ? " has-thumb" : ""}`}>
        {embed.author.name && (
          <div className="dc-embed-author">
            {embed.author.icon_url && <img src={resolve(embed.author.icon_url)} alt="" />}
            {embed.author.url ? (
              <a href={embed.author.url} target="_blank" rel="noreferrer">{embed.author.name}</a>
            ) : (
              <span>{embed.author.name}</span>
            )}
          </div>
        )}
        {embed.title && (
          <div className="dc-embed-title">
            {embed.url ? (
              <a href={embed.url} target="_blank" rel="noreferrer">{parseInline(embed.title, ctx)}</a>
            ) : (
              parseInline(embed.title, ctx)
            )}
          </div>
        )}
        {embed.description && (
          <div className="dc-embed-desc">
            <Markdown text={embed.description} lang={lang} />
          </div>
        )}
        {embed.fields.length > 0 && (
          <div className="dc-embed-fields">
            {fieldRows(embed.fields, !!thumb).map((row, i) => (
              <div key={i} className="dc-embed-field-row" style={{ gridTemplateColumns: `repeat(${row.length}, 1fr)` }}>
                {row.map((f) => (
                  <div key={f.id} className="dc-embed-field">
                    <div className="dc-embed-field-name">{parseInline(f.name, { ...ctx })}</div>
                    <div className="dc-embed-field-value">
                      <Markdown text={f.value} lang={lang} />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        {image && <img className="dc-embed-image" src={image} alt="" />}
        {thumb && <img className="dc-embed-thumb" src={thumb} alt="" />}
        {(embed.footer.text || tsText) && (
          <div className="dc-embed-footer">
            {embed.footer.icon_url && embed.footer.text && <img src={resolve(embed.footer.icon_url)} alt="" />}
            <span>
              {embed.footer.text}
              {embed.footer.text && tsText && " • "}
              {tsText}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Gallery({ items, resolve }: { items: { id: string; url: string; spoiler: boolean; description: string }[]; resolve: Resolve }) {
  const n = items.length;
  const cols = n === 1 ? 1 : n === 2 || n === 4 ? 2 : 3;
  return (
    <div className={`dc-gallery n-${Math.min(n, 5)}`} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {items.map((it) => (
        <div key={it.id} className={`dc-gallery-item${it.spoiler ? " spoiler" : ""}`}>
          {it.url.trim() && <img src={resolve(it.url.trim())} alt={it.description} />}
        </div>
      ))}
    </div>
  );
}

function ComponentPreview({ comp, resolve, lang }: { comp: TopComponent; resolve: Resolve; lang: string }) {
  const { t } = useI18n();
  switch (comp.kind) {
    case "actionRow":
      return (
        <div className="dc-action-row">
          {comp.buttons.map((b) => (
            <PreviewButton key={b.id} b={b} />
          ))}
        </div>
      );
    case "text":
      return (
        <div className="dc-text">
          <Markdown text={comp.content} lang={lang} />
        </div>
      );
    case "section":
      return (
        <div className="dc-section">
          <div className="dc-section-texts">
            {comp.texts.map((tx) => (
              <div key={tx.id} className="dc-text">
                <Markdown text={tx.content} lang={lang} />
              </div>
            ))}
          </div>
          <div className="dc-section-accessory">
            {comp.accessory.type === "thumbnail" ? (
              comp.accessory.thumbnail.url.trim() ? (
                <img
                  className={`dc-thumb${comp.accessory.thumbnail.spoiler ? " spoiler" : ""}`}
                  src={resolve(comp.accessory.thumbnail.url.trim())}
                  alt={comp.accessory.thumbnail.description}
                />
              ) : (
                <div className="dc-thumb placeholder" />
              )
            ) : (
              <PreviewButton b={comp.accessory.button} />
            )}
          </div>
        </div>
      );
    case "gallery":
      return <Gallery items={comp.items} resolve={resolve} />;
    case "file": {
      const name = comp.url.replace(/^attachment:\/\//, "") || "file";
      return (
        <div className={`dc-file${comp.spoiler ? " spoiler" : ""}`}>
          <Icon name="file" size={28} />
          <span className="dc-file-name">{name}</span>
        </div>
      );
    }
    case "separator":
      return <div className={`dc-separator spacing-${comp.spacing}${comp.divider ? " divider" : ""}`} />;
    case "container":
      return (
        <div
          className={`dc-container${comp.spoiler ? " spoiler" : ""}`}
          style={{ borderLeftColor: comp.accentColor === null ? "transparent" : hex(comp.accentColor) }}
        >
          {comp.children.map((c) => (
            <ComponentPreview key={c.id} comp={c} resolve={resolve} lang={lang} />
          ))}
        </div>
      );
    case "raw": {
      let type = "?";
      try {
        type = String(JSON.parse(comp.json).type ?? "?");
      } catch {
        /* JSON invalide */
      }
      return <div className="dc-raw">{t("comp.raw")} · type {type}</div>;
    }
  }
}

function AttachmentsPreview({ attachments, urls }: { attachments: Attachment[]; urls: Record<string, string> }) {
  const media = attachments.filter((a) => (isImage(a) || isVideo(a)) && urls[a.id]);
  const others = attachments.filter((a) => !media.includes(a));
  return (
    <>
      {media.length > 0 && (
        <div className="dc-gallery" style={{ gridTemplateColumns: `repeat(${media.length === 1 ? 1 : media.length === 2 || media.length === 4 ? 2 : 3}, 1fr)` }}>
          {media.map((a) => (
            <div key={a.id} className={`dc-gallery-item${a.spoiler ? " spoiler" : ""}`}>
              {isVideo(a) ? <video src={urls[a.id]} controls /> : <img src={urls[a.id]} alt={a.description} />}
            </div>
          ))}
        </div>
      )}
      {others.map((a) => (
        <div key={a.id} className="dc-file">
          <Icon name="file" size={28} />
          <div>
            <div className="dc-file-name">{attachmentFilename(a)}</div>
            <div className="dc-file-size">{formatSize(a.size)}</div>
          </div>
        </div>
      ))}
    </>
  );
}

export function MessagePreview({ message, webhook, first }: { message: Message; webhook: WebhookInfo | null; first: boolean }) {
  const { t, lang } = useI18n();
  const urls = useAttachmentUrls(message.attachments);
  const [now] = useState(() => new Date());

  const resolve = useMemo<Resolve>(() => {
    const byName: Record<string, string> = {};
    for (const a of message.attachments) if (urls[a.id]) byName[attachmentFilename(a)] = urls[a.id];
    return (url: string) => (url.startsWith("attachment://") ? byName[url.slice(13)] ?? "" : url);
  }, [message.attachments, urls]);

  const name = message.username.trim() || webhook?.name || "Webhook";
  const avatar = message.avatarUrl.trim() || (webhook ? avatarUrl(webhook) : "https://cdn.discordapp.com/embed/avatars/0.png");
  const time = now.toLocaleTimeString(lang === "fr" ? "fr-FR" : "en-US", { hour: "2-digit", minute: "2-digit" });

  const showEmbeds = !message.componentsV2 && !message.suppressEmbeds;
  const empty =
    !message.componentsV2 &&
    !message.content.trim() &&
    message.embeds.length === 0 &&
    message.attachments.length === 0 &&
    message.components.length === 0;

  return (
    <article className={`dc-message${first ? " first" : ""}`}>
      <img className="dc-avatar" src={avatar} alt="" />
      <div className="dc-body">
        <header className="dc-header">
          <span className="dc-username">{name}</span>
          <span className="dc-app-tag">{t("preview.app")}</span>
          <span className="dc-time">
            {t("preview.today")} {time}
          </span>
        </header>

        {empty && <p className="dc-empty">{t("preview.empty")}</p>}

        {message.componentsV2 ? (
          <div className="dc-v2">
            {message.components.map((c) => (
              <ComponentPreview key={c.id} comp={c} resolve={resolve} lang={lang} />
            ))}
          </div>
        ) : (
          <>
            {message.content && (
              <div className="dc-content">
                <Markdown text={message.content} lang={lang} />
                {message.messageLink && <span className="dc-edited"> {t("preview.edited")}</span>}
              </div>
            )}
            {showEmbeds && message.embeds.length > 0 && (
              <div className="dc-embeds">
                {message.embeds.map((e) => (
                  <EmbedPreview key={e.id} embed={e} resolve={resolve} lang={lang} />
                ))}
              </div>
            )}
            <AttachmentsPreview attachments={message.attachments} urls={urls} />
            {message.components.map((c) => (
              <ComponentPreview key={c.id} comp={c} resolve={resolve} lang={lang} />
            ))}
          </>
        )}
      </div>
    </article>
  );
}
