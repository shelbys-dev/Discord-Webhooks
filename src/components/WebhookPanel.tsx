"use client";

/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { avatarUrl, type WebhookInfo } from "@/lib/discord";
import { useI18n } from "@/lib/i18n";
import { loadSavedWebhooks, saveSavedWebhooks } from "@/lib/storage";
import type { SavedWebhook } from "@/lib/types";
import { Icon } from "./ui";

export type InfoState = { state: "empty" | "invalid" | "loading" | "error" } | { state: "ok"; info: WebhookInfo };

export function WebhookPanel({
  url,
  onChange,
  info,
}: {
  url: string;
  onChange: (url: string) => void;
  info: InfoState;
}) {
  const { t } = useI18n();
  const [saved, setSaved] = useState<SavedWebhook[]>(loadSavedWebhooks);
  const [reveal, setReveal] = useState(false);

  const persist = (list: SavedWebhook[]) => {
    setSaved(list);
    saveSavedWebhooks(list);
  };
  const current = saved.find((s) => s.url === url.trim());

  return (
    <section className="card level-1 open webhook-card">
      <header className="panel-head">
        <span className="icon-chip" aria-hidden="true">
          <Icon name="link" />
        </span>
        <h2 className="panel-title">{t("webhook.title")}</h2>
        {info.state === "ok" && <span className="status-pill ok">{t("webhook.connected")}</span>}
        {info.state === "loading" && <span className="status-pill">{t("webhook.checking")}</span>}
        {info.state === "invalid" && <span className="status-pill bad">{t("webhook.invalidShort")}</span>}
        {info.state === "error" && <span className="status-pill bad">{t("webhook.notFoundShort")}</span>}
      </header>
      <div className="card-body">
        <div className="field">
          <div className="field-head">
            <label htmlFor="webhook-url">{t("webhook.url")}</label>
          </div>
          <div className="row">
            <input
              id="webhook-url"
              className="input"
              type={reveal ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              placeholder={t("webhook.placeholder")}
              value={url}
              onChange={(e) => onChange(e.target.value)}
              onFocus={() => setReveal(true)}
              onBlur={() => setReveal(false)}
            />
          </div>
          <p className="hint">{t("webhook.secret")}</p>
        </div>

        {info.state === "invalid" && <p className="error-text">{t("webhook.invalid")}</p>}
        {info.state === "error" && <p className="error-text">{t("webhook.notFound")}</p>}
        {info.state === "loading" && <p className="hint">{t("webhook.checking")}</p>}
        {info.state === "ok" && (
          <div className="webhook-info">
            <img src={avatarUrl(info.info)} alt="" />
            <div>
              <strong>{info.info.name}</strong>
              <div className="hint">
                {t("webhook.channel")} <code>{info.info.channel_id}</code>
              </div>
              {info.info.application_id && <div className="hint">{t("webhook.app")}</div>}
            </div>
          </div>
        )}

        <div className="row wrap">
          <select
            className="input input-sm grow"
            aria-label={t("webhook.saved")}
            value={current ? current.url : ""}
            onChange={(e) => e.target.value && onChange(e.target.value)}
          >
            <option value="">{saved.length ? t("webhook.savedNone") : `${t("webhook.saved")} (0)`}</option>
            {saved.map((s) => (
              <option key={s.url} value={s.url}>
                {s.name}
              </option>
            ))}
          </select>
          {current ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => persist(saved.filter((s) => s.url !== current.url))}>
              <Icon name="trash" /> {t("webhook.remove")}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={info.state !== "ok"}
              onClick={() => info.state === "ok" && persist([...saved, { name: info.info.name ?? "Webhook", url: url.trim() }])}
            >
              {t("webhook.save")}
            </button>
          )}
        </div>
        <p className="hint">{t("webhook.savedNote")}</p>
      </div>
    </section>
  );
}
