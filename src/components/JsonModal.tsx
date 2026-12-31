"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { buildPayload, messageFromPayload } from "@/lib/model";
import type { Message } from "@/lib/types";
import { Icon } from "./ui";

function payloadText(m: Message): string {
  try {
    const p = buildPayload(m, "create");
    delete p.attachments;
    return JSON.stringify(p, null, 2);
  } catch (e) {
    return `// ${(e as Error).message}`;
  }
}

/** Accepte un payload, un tableau de payloads, ou un export { messages: [{ data }] }. */
function parseInput(text: string): Message[] {
  const data = JSON.parse(text);
  const list: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.messages)
      ? data.messages.map((m: { data?: unknown }) => m?.data ?? m)
      : [data];
  if (!list.length || list.some((p) => !p || typeof p !== "object")) throw new Error("invalid");
  return list.map((p) => messageFromPayload(p as Record<string, unknown>));
}

export function JsonModal({
  messages,
  onApply,
  onClose,
}: {
  messages: Message[];
  onApply: (index: number, parsed: Message[]) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [text, setText] = useState(() => payloadText(messages[0]));
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} className="modal" onClose={onClose} aria-labelledby="json-title">
      <header className="modal-head">
        <h2 id="json-title">{t("json.title")}</h2>
        <button type="button" className="icon-btn" title={t("common.close")} onClick={() => dialogRef.current?.close()}>
          <Icon name="close" size={20} />
        </button>
      </header>
      <p className="hint">{t("json.help")}</p>
      {messages.length > 1 && (
        <div className="row">
          <label htmlFor="json-msg">{t("json.message")}</label>
          <select
            id="json-msg"
            className="input input-sm"
            value={index}
            onChange={(e) => {
              const i = Number(e.target.value);
              setIndex(i);
              setText(payloadText(messages[i]));
              setError("");
            }}
          >
            {messages.map((m, i) => (
              <option key={m.id} value={i}>
                {t("json.message")} {i + 1}
              </option>
            ))}
          </select>
        </div>
      )}
      <textarea className="input textarea mono json-area" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
      {error && <p className="error-text">{error}</p>}
      <footer className="row end">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          <Icon name="copy" /> {copied ? t("json.copied") : t("json.copy")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            try {
              onApply(index, parseInput(text));
              dialogRef.current?.close();
            } catch (e) {
              setError(`${t("json.invalid")} : ${(e as Error).message}`);
            }
          }}
        >
          {t("json.apply")}
        </button>
      </footer>
    </dialog>
  );
}
