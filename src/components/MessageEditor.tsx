"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { LIMITS, newComponent } from "@/lib/model";
import type { Message } from "@/lib/types";
import { ComponentsEditor } from "./ComponentsEditor";
import { EmbedsEditor } from "./EmbedEditor";
import { FilesEditor } from "./FilesEditor";
import { Collapsible, Icon, ListActions, TextArea, TextInput, Toggle, type Update } from "./ui";

export type Status =
  | { state: "idle" }
  | { state: "loading"; action: "send" | "load" | "delete" }
  | { state: "success"; kind: "sent" | "edited" | "loaded" | "deleted"; link?: string }
  | { state: "error"; message: string; details: string[] };

export type MessageActions = {
  send: () => void;
  load: (link: string) => void;
  remove: () => void;
  canSend: boolean;
};

export function StatusBox({ status, onUseForEdit }: { status: Status; onUseForEdit?: (link: string) => void }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  if (status.state === "idle" || status.state === "loading") return null;
  if (status.state === "error") {
    return (
      <div className="alert alert-error" role="alert">
        <strong>{status.message}</strong>
        {status.details.length > 0 && (
          <ul>
            {status.details.map((d, i) => (
              <li key={i}>
                <code>{d}</code>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  const labels = { sent: "actions.sent", edited: "actions.edited", loaded: "edit.loaded", deleted: "edit.deleted" } as const;
  return (
    <div className="alert alert-success" role="status">
      <strong>{t(labels[status.kind])}</strong>
      {status.link && (
        <div className="row wrap">
          <a className="btn btn-ghost btn-sm" href={status.link} target="_blank" rel="noreferrer">
            <Icon name="external" /> {t("actions.open")}
          </a>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              navigator.clipboard.writeText(status.link!);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <Icon name="link" /> {copied ? t("json.copied") : t("actions.copyLink")}
          </button>
          {status.kind === "sent" && onUseForEdit && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onUseForEdit(status.link!)}>
              {t("actions.useForEdit")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MessageEditor({
  message,
  index,
  count,
  update,
  onMove,
  onDuplicate,
  onRemove,
  status,
  actions,
}: {
  message: Message;
  index: number;
  count: number;
  update: Update<Message>;
  onMove: (d: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  status: Status;
  actions: MessageActions;
}) {
  const { t } = useI18n();
  const editing = !!message.messageLink.trim();
  const [linkInput, setLinkInput] = useState(message.messageLink);
  const busy = status.state === "loading";

  const preview = message.content.split("\n")[0].slice(0, 40) || message.embeds[0]?.title || "";

  return (
    <Collapsible
      level={1}
      title={
        <>
          {t("message.title")} {index + 1}
          {preview && <span className="muted"> · {preview}</span>}
        </>
      }
      badge={<span className={`pill ${editing ? "pill-edit" : "pill-new"}`}>{editing ? t("message.editing") : t("message.new")}</span>}
      actions={<ListActions index={index} length={count} onMove={onMove} onDuplicate={onDuplicate} onRemove={onRemove} />}
    >
      {/* Modifier un message existant */}
      <Collapsible title={t("edit.title")} level={2} defaultOpen={editing}>
        <div className="row-start">
          <div className="grow">
            <TextInput label={t("edit.link")} value={linkInput} placeholder={t("edit.placeholder")} onChange={setLinkInput} hint={t("edit.help")} />
          </div>
          <button
            type="button"
            className="btn btn-secondary align-input"
            disabled={busy || !linkInput.trim() || !actions.canSend}
            onClick={() => actions.load(linkInput)}
          >
            {busy && status.action === "load" ? t("edit.loading") : t("edit.load")}
          </button>
        </div>
        {editing && (
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setLinkInput("");
                update((m) => {
                  m.messageLink = "";
                  m.attachments = m.attachments.filter((a) => !a.existingId);
                });
              }}
            >
              {t("edit.clear")}
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              disabled={busy || !actions.canSend}
              onClick={() => window.confirm(t("edit.deleteConfirm")) && actions.remove()}
            >
              <Icon name="trash" /> {t("edit.delete")}
            </button>
          </div>
        )}
      </Collapsible>

      {/* Profil */}
      <Collapsible title={t("profile.title")} level={2} defaultOpen={!editing && !!(message.username || message.avatarUrl)}>
        {editing && <p className="hint">{t("profile.editNote")}</p>}
        <div className="grid-2">
          <TextInput label={t("profile.username")} value={message.username} max={LIMITS.username} disabled={editing} onChange={(v) => update((m) => void (m.username = v))} />
          <TextInput label={t("profile.avatar")} value={message.avatarUrl} placeholder="https://" disabled={editing} onChange={(v) => update((m) => void (m.avatarUrl = v))} />
        </div>
      </Collapsible>

      {/* Type de message */}
      <div className="segmented" role="radiogroup" aria-label={t("mode.title")}>
        <button
          type="button"
          role="radio"
          aria-checked={!message.componentsV2}
          className={!message.componentsV2 ? "active" : ""}
          onClick={() =>
            update((m) => {
              if (!m.componentsV2) return;
              m.componentsV2 = false;
              m.components = m.components.filter((c) => c.kind === "actionRow" || c.kind === "raw");
            })
          }
        >
          {t("mode.classic")}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={message.componentsV2}
          className={message.componentsV2 ? "active" : ""}
          onClick={() =>
            update((m) => {
              if (m.componentsV2) return;
              m.componentsV2 = true;
              // Reprend le contenu existant dans un bloc texte pour ne rien perdre.
              if (m.content.trim() && !m.components.some((c) => c.kind !== "actionRow")) {
                const text = newComponent("text");
                if (text.kind === "text") text.content = m.content;
                m.components.unshift(text);
              }
            })
          }
        >
          {t("mode.v2")}
        </button>
      </div>
      {message.componentsV2 && (
        <p className="hint">
          {t("mode.v2Help")} {editing && t("mode.v2Irreversible")}
        </p>
      )}

      {!message.componentsV2 && (
        <>
          <TextArea
            label={t("content.title")}
            value={message.content}
            placeholder={t("content.placeholder")}
            max={LIMITS.content}
            rows={5}
            onChange={(v) => update((m) => void (m.content = v))}
          />
          <EmbedsEditor message={message} update={update} />
        </>
      )}

      <ComponentsEditor message={message} update={update} />
      <FilesEditor message={message} update={update} />

      <Collapsible title={t("thread.title")} level={2} defaultOpen={!!(message.threadId || message.threadName)}>
        <TextInput
          label={t("thread.id")}
          value={message.threadId}
          placeholder="123456789012345678"
          hint={t("thread.idHelp")}
          onChange={(v) => update((m) => void (m.threadId = v.replace(/\D/g, "")))}
        />
        {!editing && (
          <>
            <TextInput label={t("thread.name")} value={message.threadName} max={100} hint={t("thread.nameHelp")} onChange={(v) => update((m) => void (m.threadName = v))} />
            <TextInput label={t("thread.tags")} value={message.appliedTags} placeholder={t("thread.tagsPlaceholder")} onChange={(v) => update((m) => void (m.appliedTags = v))} />
          </>
        )}
      </Collapsible>

      <Collapsible title={t("options.title")} level={2} defaultOpen={false}>
        <div className="stack-sm">
          <Toggle label={t("options.silent")} checked={message.silent} disabled={editing} onChange={(v) => update((m) => void (m.silent = v))} />
          <Toggle label={t("options.suppressEmbeds")} checked={message.suppressEmbeds} onChange={(v) => update((m) => void (m.suppressEmbeds = v))} />
          <Toggle label={t("options.tts")} checked={message.tts} disabled={editing} onChange={(v) => update((m) => void (m.tts = v))} />
          <Toggle label={t("options.blockMentions")} checked={message.blockMentions} onChange={(v) => update((m) => void (m.blockMentions = v))} />
        </div>
      </Collapsible>

      <StatusBox
        status={status}
        onUseForEdit={(link) => {
          // Recharge depuis Discord pour récupérer les pièces jointes réellement envoyées.
          setLinkInput(link);
          actions.load(link);
        }}
      />

      <div className="row end">
        <button type="button" className="btn btn-primary" disabled={busy || !actions.canSend} onClick={actions.send}>
          <Icon name="send" /> {busy && status.action === "send" ? t("actions.sending") : editing ? t("actions.edit") : t("actions.send")}
        </button>
      </div>
    </Collapsible>
  );
}
