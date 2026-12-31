"use client";

import { useI18n } from "@/lib/i18n";
import { LIMITS, cloneWithNewIds, embedCharCount, newEmbed, uid } from "@/lib/model";
import type { Embed, Message } from "@/lib/types";
import { Collapsible, ColorInput, Field, Icon, ListActions, TextArea, TextInput, Toggle, hex, moveItem, type Update } from "./ui";

function toLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

function EmbedEditor({ embed, update }: { embed: Embed; update: Update<Embed> }) {
  const { t } = useI18n();
  return (
    <div className="stack">
      <Collapsible title={t("embed.author")} level={3} defaultOpen={!!embed.author.name}>
        <TextInput label={t("embed.authorName")} value={embed.author.name} max={LIMITS.author} onChange={(v) => update((e) => void (e.author.name = v))} />
        <div className="grid-2">
          <TextInput label={t("embed.authorUrl")} value={embed.author.url} onChange={(v) => update((e) => void (e.author.url = v))} placeholder="https://" />
          <TextInput label={t("embed.authorIcon")} value={embed.author.icon_url} onChange={(v) => update((e) => void (e.author.icon_url = v))} placeholder="https://" />
        </div>
      </Collapsible>

      <Collapsible title={t("embed.body")} level={3}>
        <TextInput label={t("embed.titleField")} value={embed.title} max={LIMITS.title} onChange={(v) => update((e) => void (e.title = v))} />
        <TextInput label={t("embed.url")} value={embed.url} onChange={(v) => update((e) => void (e.url = v))} placeholder="https://" />
        <TextArea label={t("embed.description")} value={embed.description} max={LIMITS.description} rows={5} onChange={(v) => update((e) => void (e.description = v))} />
        <ColorInput label={t("embed.color")} value={embed.color} onChange={(v) => update((e) => void (e.color = v))} />
      </Collapsible>

      <Collapsible
        title={t("embed.fields")}
        level={3}
        defaultOpen={embed.fields.length > 0}
        badge={<span className="badge">{embed.fields.length}/{LIMITS.fields}</span>}
      >
        {embed.fields.map((f, i) => (
          <Collapsible
            key={f.id}
            level={3}
            title={f.name || `${t("embed.fieldName")} ${i + 1}`}
            actions={
              <ListActions
                index={i}
                length={embed.fields.length}
                onMove={(d) => update((e) => moveItem(e.fields, i, d))}
                onDuplicate={() => update((e) => void e.fields.splice(i + 1, 0, { ...f, id: uid() }))}
                onRemove={() => update((e) => void e.fields.splice(i, 1))}
              />
            }
          >
            <TextInput label={t("embed.fieldName")} value={f.name} max={LIMITS.fieldName} onChange={(v) => update((e) => void (e.fields[i].name = v))} />
            <TextArea label={t("embed.fieldValue")} value={f.value} max={LIMITS.fieldValue} rows={3} onChange={(v) => update((e) => void (e.fields[i].value = v))} />
            <Toggle label={t("embed.inline")} checked={f.inline} onChange={(v) => update((e) => void (e.fields[i].inline = v))} />
          </Collapsible>
        ))}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={embed.fields.length >= LIMITS.fields}
          onClick={() => update((e) => void e.fields.push({ id: uid(), name: "", value: "", inline: false }))}
        >
          <Icon name="plus" /> {t("embed.addField")}
        </button>
      </Collapsible>

      <Collapsible title={t("embed.images")} level={3} defaultOpen={!!(embed.image || embed.thumbnail)}>
        <TextInput label={t("embed.image")} value={embed.image} onChange={(v) => update((e) => void (e.image = v))} placeholder="https:// | attachment://image.png" />
        <TextInput label={t("embed.thumbnail")} value={embed.thumbnail} onChange={(v) => update((e) => void (e.thumbnail = v))} placeholder="https://" />
      </Collapsible>

      <Collapsible title={t("embed.footer")} level={3} defaultOpen={!!(embed.footer.text || embed.timestamp)}>
        <TextInput label={t("embed.footerText")} value={embed.footer.text} max={LIMITS.footer} onChange={(v) => update((e) => void (e.footer.text = v))} />
        <TextInput label={t("embed.footerIcon")} value={embed.footer.icon_url} onChange={(v) => update((e) => void (e.footer.icon_url = v))} placeholder="https://" />
        <Field label={t("embed.timestamp")}>
          <div className="row">
            <input
              type="datetime-local"
              className="input"
              value={toLocalInput(embed.timestamp)}
              onChange={(ev) => update((e) => void (e.timestamp = ev.target.value ? new Date(ev.target.value).toISOString() : ""))}
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => update((e) => void (e.timestamp = new Date().toISOString()))}>
              {t("embed.now")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => update((e) => void (e.timestamp = ""))}>
              {t("embed.clear")}
            </button>
          </div>
        </Field>
      </Collapsible>
    </div>
  );
}

export function EmbedsEditor({ message, update }: { message: Message; update: Update<Message> }) {
  const { t } = useI18n();
  const total = message.embeds.reduce((n, e) => n + embedCharCount(e), 0);
  return (
    <Collapsible
      title={t("embeds.title")}
      level={2}
      badge={
        <span className={`badge${total > LIMITS.embedTotal ? " over" : ""}`}>
          {message.embeds.length}/{LIMITS.embeds} · {total}/{LIMITS.embedTotal}
        </span>
      }
    >
      {message.embeds.map((embed, i) => (
        <Collapsible
          key={embed.id}
          level={2}
          accent={embed.color === null ? undefined : hex(embed.color)}
          title={embed.title || embed.author.name || `${t("embed.title")} ${i + 1}`}
          actions={
            <ListActions
              index={i}
              length={message.embeds.length}
              onMove={(d) => update((m) => moveItem(m.embeds, i, d))}
              onDuplicate={
                message.embeds.length < LIMITS.embeds
                  ? () => update((m) => void m.embeds.splice(i + 1, 0, cloneWithNewIds(embed)))
                  : undefined
              }
              onRemove={() => update((m) => void m.embeds.splice(i, 1))}
            />
          }
        >
          <EmbedEditor embed={embed} update={(fn) => update((m) => fn(m.embeds[i]))} />
        </Collapsible>
      ))}
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={message.embeds.length >= LIMITS.embeds}
        onClick={() => update((m) => void m.embeds.push(newEmbed()))}
      >
        <Icon name="plus" /> {t("embeds.add")}
      </button>
    </Collapsible>
  );
}
