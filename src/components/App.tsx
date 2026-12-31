"use client";

import { produce } from "immer";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import {
  DiscordError,
  deleteMessage,
  getMessage,
  getWebhook,
  messageUrl,
  parseMessageLink,
  parseWebhookUrl,
  sendMessage,
  type ParsedWebhook,
} from "@/lib/discord";
import { I18nProvider, useI18n, type Lang } from "@/lib/i18n";
import { cloneWithNewIds, messageFromApi, newMessage } from "@/lib/model";
import { decodeShare, encodeShare } from "@/lib/share";
import { loadWorkspace, normalizeMessage, saveWorkspace } from "@/lib/storage";
import type { Message, Workspace } from "@/lib/types";
import { JsonModal } from "./JsonModal";
import { MessageEditor, StatusBox, type Status } from "./MessageEditor";
import { MessagePreview } from "./Preview";
import { Icon, moveItem } from "./ui";
import { WebhookPanel, type InfoState } from "./WebhookPanel";

const IDLE: Status = { state: "idle" };

function Editor() {
  const { t, lang, setLang } = useI18n();
  const [ws, setWs] = useState<Workspace>(loadWorkspace);
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [info, setInfo] = useState<InfoState>({ state: "empty" });
  const [toast, setToast] = useState("");
  const [tab, setTab] = useState<"editor" | "preview">("editor");
  const [jsonOpen, setJsonOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const mutate = useCallback((fn: (d: Workspace) => void) => {
    setWs((prev) =>
      produce(prev, (d) => {
        fn(d);
      }),
    );
  }, []);
  const setStatus = (id: string, s: Status) => setStatuses((prev) => ({ ...prev, [id]: s }));
  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  // Sauvegarde automatique du brouillon.
  useEffect(() => {
    const id = setTimeout(() => saveWorkspace(ws), 300);
    return () => clearTimeout(id);
  }, [ws]);

  // Chargement d'un lien de partage (#data=…).
  useEffect(() => {
    const m = window.location.hash.match(/^#data=(.+)$/);
    if (!m) return;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    decodeShare(m[1])
      .then((msgs) => {
        if (!window.confirm(t("header.shareConfirm"))) return;
        mutate((d) => void (d.messages = msgs.map(normalizeMessage)));
        notify(t("header.shareLoaded"));
      })
      .catch(() => notify(t("header.shareError")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vérification du webhook.
  const webhook = useMemo(() => parseWebhookUrl(ws.webhookUrl), [ws.webhookUrl]);
  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => {
      if (!ws.webhookUrl.trim()) return setInfo({ state: "empty" });
      if (!webhook) return setInfo({ state: "invalid" });
      setInfo({ state: "loading" });
      getWebhook(webhook)
        .then((i) => !cancelled && setInfo({ state: "ok", info: i }))
        .catch(() => !cancelled && setInfo({ state: "error" }));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [webhook, ws.webhookUrl]);

  const webhookInfo = info.state === "ok" ? info.info : null;

  const errorStatus = (e: unknown): Status => {
    if (e instanceof DiscordError) {
      if (e.status === 0) return { state: "error", message: t("error.network"), details: [] };
      return { state: "error", message: `${t("error.title")} (${e.status}) : ${e.message}`, details: e.details };
    }
    return { state: "error", message: (e as Error).message ?? String(e), details: [] };
  };

  const send = async (w: ParsedWebhook, m: Message): Promise<boolean> => {
    const link = m.messageLink.trim() ? parseMessageLink(m.messageLink) : null;
    if (m.messageLink.trim() && !link) {
      setStatus(m.id, { state: "error", message: t("edit.invalid"), details: [] });
      return false;
    }
    setStatus(m.id, { state: "loading", action: "send" });
    try {
      const res = await sendMessage(w, m, { editMessageId: link?.messageId, threadId: m.threadId || undefined });
      setStatus(m.id, {
        state: "success",
        kind: link ? "edited" : "sent",
        link: messageUrl(webhookInfo?.guild_id, res.channel_id, res.id),
      });
      return true;
    } catch (e) {
      setStatus(m.id, errorStatus(e));
      return false;
    }
  };

  const load = async (w: ParsedWebhook, m: Message, input: string) => {
    const link = parseMessageLink(input);
    if (!link) return setStatus(m.id, { state: "error", message: t("edit.invalid"), details: [] });
    setStatus(m.id, { state: "loading", action: "load" });
    try {
      const wInfo = webhookInfo ?? (await getWebhook(w));
      const threadId =
        link.channelId && link.channelId !== wInfo.channel_id ? link.channelId : m.threadId || undefined;
      const api = await getMessage(w, link.messageId, threadId);
      const url = messageUrl(wInfo.guild_id, api.channel_id, api.id);
      mutate((d) => {
        const i = d.messages.findIndex((x) => x.id === m.id);
        if (i >= 0) d.messages[i] = messageFromApi(api, { id: m.id, messageLink: url, threadId: threadId ?? "" });
      });
      setStatus(m.id, { state: "success", kind: "loaded", link: url });
    } catch (e) {
      setStatus(m.id, errorStatus(e));
    }
  };

  const remove = async (w: ParsedWebhook, m: Message) => {
    const link = parseMessageLink(m.messageLink);
    if (!link) return;
    setStatus(m.id, { state: "loading", action: "delete" });
    try {
      await deleteMessage(w, link.messageId, m.threadId || undefined);
      mutate((d) => {
        const x = d.messages.find((y) => y.id === m.id);
        if (x) {
          x.messageLink = "";
          x.attachments = x.attachments.filter((a) => !a.existingId);
        }
      });
      setStatus(m.id, { state: "success", kind: "deleted" });
    } catch (e) {
      setStatus(m.id, errorStatus(e));
    }
  };

  const [sendingAll, setSendingAll] = useState(false);
  const sendAll = async () => {
    if (!webhook) return notify(t("actions.noWebhook"));
    setSendingAll(true);
    for (const m of ws.messages) {
      if (!(await send(webhook, m))) break;
    }
    setSendingAll(false);
  };

  const resetAll = () => {
    if (window.confirm(t("header.resetConfirm"))) mutate((d) => void (d.messages = [newMessage()]));
  };

  const goTo = (next: "editor" | "preview") => {
    setTab(next);
    setMenuOpen(false);
    document.querySelector(next === "editor" ? ".editor-pane" : ".preview-pane")?.scrollTo({ top: 0 });
  };

  const langSelect = (
    <select className="input input-sm lang-select" value={lang} aria-label="Langue / Language" onChange={(e) => setLang(e.target.value as Lang)}>
      <option value="fr">FR</option>
      <option value="en">EN</option>
    </select>
  );

  const share = async () => {
    const data = await encodeShare(ws);
    const url = `${window.location.origin}${window.location.pathname}#data=${data}`;
    await navigator.clipboard.writeText(url);
    notify(t("header.shareCopied"));
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-logo" aria-hidden="true">
            <Icon name="send" size={18} />
          </span>
          <div>
            <h1>Webhooks</h1>
            <p className="brand-tagline">{t("app.tagline")}</p>
          </div>
        </div>
        <div className="topbar-actions topbar-group">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setJsonOpen(true)}>
            {"{ }"} {t("header.json")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={share}>
            <Icon name="link" /> {t("header.share")}
          </button>
          <button type="button" className="btn btn-danger-ghost btn-sm" onClick={resetAll}>
            <Icon name="trash" /> {t("header.reset")}
          </button>
          {langSelect}
        </div>
      </header>

      <main className="layout">
        <div className={`pane editor-pane${tab === "editor" ? " show" : ""}`}>
          <WebhookPanel url={ws.webhookUrl} info={info} onChange={(v) => mutate((d) => void (d.webhookUrl = v))} />

          {ws.messages.map((m, i) => (
            <MessageEditor
              key={m.id}
              message={m}
              index={i}
              count={ws.messages.length}
              status={statuses[m.id] ?? IDLE}
              update={(fn) =>
                mutate((d) => {
                  const x = d.messages.find((y) => y.id === m.id);
                  if (x) fn(x);
                })
              }
              onMove={(dir) => mutate((d) => moveItem(d.messages, i, dir))}
              onDuplicate={() =>
                mutate((d) => void d.messages.splice(i + 1, 0, { ...cloneWithNewIds(m), messageLink: "", attachments: m.attachments.filter((a) => !a.existingId) }))
              }
              onRemove={() =>
                mutate((d) => {
                  d.messages.splice(i, 1);
                  if (!d.messages.length) d.messages.push(newMessage());
                })
              }
              actions={{
                canSend: !!webhook && !sendingAll,
                send: () => (webhook ? void send(webhook, m) : notify(t("actions.noWebhook"))),
                load: (input) => (webhook ? void load(webhook, m, input) : notify(t("actions.noWebhook"))),
                remove: () => webhook && void remove(webhook, m),
              }}
            />
          ))}

          <div className="row between sticky-actions">
            <button type="button" className="btn btn-secondary" onClick={() => mutate((d) => void d.messages.push(newMessage()))}>
              <Icon name="plus" /> {t("message.add")}
            </button>
            <button type="button" className="btn btn-primary desktop-only" disabled={!webhook || sendingAll} onClick={sendAll}>
              <Icon name="send" /> {sendingAll ? t("actions.sending") : `${t("actions.sendAll")} (${ws.messages.length})`}
            </button>
            {/* Sur mobile : on passe d'abord par l'aperçu avant d'envoyer. */}
            <button type="button" className="btn btn-primary mobile-only" onClick={() => goTo("preview")}>
              <Icon name="eye" /> {t("review.open")}
            </button>
          </div>
        </div>

        <div className={`pane preview-pane${tab === "preview" ? " show" : ""}`} aria-label={t("tabs.preview")}>
          <header className="preview-head">
            <Icon name="eye" />
            <span className="preview-title">{webhookInfo?.name ?? t("tabs.preview")}</span>
            <span className="status-pill">{t("preview.live")}</span>
          </header>
          <div className="dc-chat">
            {ws.messages.map((m, i) => (
              <MessagePreview key={m.id} message={m} webhook={webhookInfo} first={i === 0} />
            ))}
          </div>

          {/* Vérification avant envoi (mobile) */}
          <section className="review-bar mobile-only" aria-label={t("review.title")}>
            <h2>{t("review.title")}</h2>
            <p className="hint">
              {webhookInfo ? (
                <>
                  {t("review.target")} <strong>{webhookInfo.name}</strong> · {ws.messages.length}{" "}
                  {ws.messages.length > 1 ? t("review.messages") : t("review.message")}
                </>
              ) : (
                t("actions.noWebhook")
              )}
            </p>
            {ws.messages.map((m, i) =>
              (statuses[m.id] ?? IDLE).state === "idle" ? null : (
                <div key={m.id} className="stack-sm">
                  <span className="section-label">
                    {t("message.title")} {i + 1}
                  </span>
                  <StatusBox status={statuses[m.id]} />
                </div>
              ),
            )}
            <div className="row">
              <button type="button" className="btn btn-secondary grow" onClick={() => goTo("editor")}>
                <Icon name="edit" /> {t("review.back")}
              </button>
              <button type="button" className="btn btn-primary grow" disabled={!webhook || sendingAll} onClick={sendAll}>
                <Icon name="send" /> {sendingAll ? t("actions.sending") : `${t("actions.sendAll")} (${ws.messages.length})`}
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Barre de navigation flottante (mobile) */}
      <nav className="bottom-nav" aria-label="Navigation">
        <button type="button" className={tab === "editor" ? "active" : ""} aria-current={tab === "editor" ? "page" : undefined} onClick={() => goTo("editor")}>
          <Icon name="edit" size={20} />
          <span>{t("tabs.editor")}</span>
        </button>
        <button type="button" className={tab === "preview" ? "active" : ""} aria-current={tab === "preview" ? "page" : undefined} onClick={() => goTo("preview")}>
          <Icon name="eye" size={20} />
          <span>{t("tabs.preview")}</span>
          <span className="nav-count">{ws.messages.length}</span>
        </button>
        <button type="button" onClick={() => setJsonOpen(true)}>
          <Icon name="code" size={20} />
          <span>{t("header.json")}</span>
        </button>
        <button type="button" onClick={share}>
          <Icon name="link" size={20} />
          <span>{t("header.share")}</span>
        </button>
        <button type="button" className={menuOpen ? "active" : ""} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name="more" size={20} />
          <span>{t("nav.more")}</span>
        </button>
      </nav>

      {menuOpen && (
        <div className="sheet-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="sheet" role="dialog" aria-label={t("nav.more")} onClick={(e) => e.stopPropagation()}>
            <div className="brand">
              <span className="brand-logo" aria-hidden="true">
                <Icon name="send" size={18} />
              </span>
              <div>
                <h1>Webhooks</h1>
                <p className="sheet-tagline">{t("app.tagline")}</p>
              </div>
            </div>
            <div className="row between">
              <span className="section-label">{t("nav.language")}</span>
              {langSelect}
            </div>
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => {
                setMenuOpen(false);
                resetAll();
              }}
            >
              <Icon name="trash" /> {t("header.reset")}
            </button>
          </div>
        </div>
      )}

      {jsonOpen && (
        <JsonModal
          messages={ws.messages}
          onClose={() => setJsonOpen(false)}
          onApply={(index, parsed) =>
            mutate((d) => {
              if (parsed.length === 1) {
                const old = d.messages[index];
                d.messages[index] = {
                  ...parsed[0],
                  id: old.id,
                  messageLink: old.messageLink,
                  threadId: old.threadId,
                  attachments: old.attachments,
                };
              } else {
                d.messages = parsed;
              }
            })
          }
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  // Le brouillon, la langue et les webhooks enregistrés viennent du localStorage.
  use(browser("The draft and settings are stored in localStorage."));
  return (
    <I18nProvider>
      <Editor />
    </I18nProvider>
  );
}
