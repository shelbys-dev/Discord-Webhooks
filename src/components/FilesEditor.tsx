"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { LIMITS, attachmentFilename, uid } from "@/lib/model";
import type { Message } from "@/lib/types";
import { Collapsible, Icon, Toggle, type Update } from "./ui";

export function formatSize(n: number) {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / 1024 / 1024).toFixed(1)} Mo`;
}

export function FilesEditor({ message, update }: { message: Message; update: Update<Message> }) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const full = message.attachments.length >= LIMITS.attachments;

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    update((m) => {
      for (const file of Array.from(files)) {
        if (m.attachments.length >= LIMITS.attachments) break;
        m.attachments.push({
          id: uid(),
          filename: file.name.replace(/^SPOILER_/, ""),
          description: "",
          spoiler: file.name.startsWith("SPOILER_"),
          size: file.size,
          contentType: file.type,
          file,
        });
      }
    });
  };

  return (
    <Collapsible
      title={t("files.title")}
      level={2}
      defaultOpen={message.attachments.length > 0}
      badge={<span className="badge">{message.attachments.length}/{LIMITS.attachments}</span>}
    >
      <div
        className={`dropzone${drag ? " drag" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <button type="button" className="btn btn-secondary btn-sm" disabled={full} onClick={() => inputRef.current?.click()}>
          <Icon name="plus" /> {t("files.add")}
        </button>
        <span className="hint">{t("files.drop")}</span>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <ul className="file-list">
        {message.attachments.map((a, i) => (
          <li key={a.id} className="file-item">
            <div className="file-main">
              <Icon name="file" size={20} />
              <div className="file-meta">
                <span className="file-name">{attachmentFilename(a)}</span>
                <span className="hint">
                  {formatSize(a.size)}
                  {a.existingId ? ` · ${t("files.existing")}` : ""} · <code>attachment://{attachmentFilename(a)}</code>
                </span>
              </div>
              <button type="button" className="icon-btn danger" title={t("message.remove")} onClick={() => update((m) => void m.attachments.splice(i, 1))}>
                <Icon name="trash" />
              </button>
            </div>
            {!a.existingId && (
              <div className="file-opts">
                <input
                  className="input input-sm"
                  placeholder={t("files.description")}
                  value={a.description}
                  onChange={(e) => update((m) => void (m.attachments[i].description = e.target.value))}
                />
                <Toggle label={t("comp.spoiler")} checked={a.spoiler} onChange={(v) => update((m) => void (m.attachments[i].spoiler = v))} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="hint">{t("files.notSaved")}</p>
    </Collapsible>
  );
}
