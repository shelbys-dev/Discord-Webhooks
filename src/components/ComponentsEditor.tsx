"use client";

import { useState } from "react";
import { useI18n, type Key } from "@/lib/i18n";
import { LIMITS, cloneWithNewIds, countV2, newButton, newComponent, uid } from "@/lib/model";
import type { Button, ContainerChild, Message, TopComponent } from "@/lib/types";
import { Collapsible, ColorInput, Icon, ListActions, Select, TextArea, TextInput, Toggle, moveItem, type Update } from "./ui";

const KIND_LABEL: Record<TopComponent["kind"], Key> = {
  actionRow: "comp.actionRow",
  text: "comp.text",
  section: "comp.section",
  gallery: "comp.gallery",
  file: "comp.file",
  separator: "comp.separator",
  container: "comp.container",
  raw: "comp.raw",
};

const CHILD_KINDS: ContainerChild["kind"][] = ["text", "section", "gallery", "actionRow", "separator", "file", "raw"];
const TOP_KINDS: TopComponent["kind"][] = ["container", ...CHILD_KINDS];

function ButtonEditor({ button, update }: { button: Button; update: Update<Button> }) {
  const { t } = useI18n();
  return (
    <div className="stack">
      <div className="grid-2">
        <Select
          label={t("comp.style")}
          value={button.style}
          options={([5, 1, 2, 3, 4] as const).map((s) => ({ value: s, label: t(`style.${s}` as Key) }))}
          onChange={(v) => update((b) => void (b.style = v))}
        />
        <TextInput label={t("comp.emoji")} value={button.emoji} placeholder={t("comp.emojiPlaceholder")} onChange={(v) => update((b) => void (b.emoji = v))} />
      </div>
      <TextInput label={t("comp.label")} value={button.label} max={80} onChange={(v) => update((b) => void (b.label = v))} />
      {button.style === 5 ? (
        <TextInput label={t("comp.url")} value={button.url} placeholder="https://" onChange={(v) => update((b) => void (b.url = v))} />
      ) : (
        <TextInput label={t("comp.customId")} value={button.customId} max={100} onChange={(v) => update((b) => void (b.customId = v))} hint={t("components.limitHelp")} />
      )}
      <Toggle label={t("comp.disabled")} checked={button.disabled} onChange={(v) => update((b) => void (b.disabled = v))} />
    </div>
  );
}

function RawEditor({ json, onChange }: { json: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  let valid = true;
  try {
    JSON.parse(json);
  } catch {
    valid = false;
  }
  return (
    <TextArea
      label={t("comp.raw")}
      value={json}
      rows={6}
      mono
      onChange={onChange}
      hint={valid ? t("comp.rawHelp") : <span className="error-text">{t("comp.rawInvalid")}</span>}
    />
  );
}

function ComponentBody({ comp, update }: { comp: TopComponent; update: Update<TopComponent> }) {
  const { t } = useI18n();

  switch (comp.kind) {
    case "actionRow":
      return (
        <div className="stack">
          {comp.buttons.map((b, i) => (
            <Collapsible
              key={b.id}
              level={3}
              title={`${t("comp.button")} ${i + 1}${b.label ? ` · ${b.label}` : ""}`}
              actions={
                <ListActions
                  index={i}
                  length={comp.buttons.length}
                  onMove={(d) => update((c) => c.kind === "actionRow" && moveItem(c.buttons, i, d))}
                  onRemove={() => update((c) => void (c.kind === "actionRow" && c.buttons.splice(i, 1)))}
                />
              }
            >
              <ButtonEditor button={b} update={(fn) => update((c) => c.kind === "actionRow" && fn(c.buttons[i]))} />
            </Collapsible>
          ))}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={comp.buttons.length >= LIMITS.buttonsPerRow}
            onClick={() => update((c) => void (c.kind === "actionRow" && c.buttons.push(newButton())))}
          >
            <Icon name="plus" /> {t("comp.addButton")}
          </button>
        </div>
      );

    case "text":
      return (
        <TextArea label={t("comp.text")} value={comp.content} rows={4} onChange={(v) => update((c) => void (c.kind === "text" && (c.content = v)))} />
      );

    case "section":
      return (
        <div className="stack">
          {comp.texts.map((tx, i) => (
            <div key={tx.id} className="row-start">
              <div className="grow">
                <TextArea
                  label={`${t("comp.text")} ${i + 1}`}
                  value={tx.content}
                  rows={3}
                  onChange={(v) => update((c) => void (c.kind === "section" && (c.texts[i].content = v)))}
                />
              </div>
              {comp.texts.length > 1 && (
                <button type="button" className="icon-btn danger" title={t("message.remove")} onClick={() => update((c) => void (c.kind === "section" && c.texts.splice(i, 1)))}>
                  <Icon name="trash" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={comp.texts.length >= 3}
            onClick={() => update((c) => void (c.kind === "section" && c.texts.push({ id: uid(), content: "" })))}
          >
            <Icon name="plus" /> {t("comp.addText")}
          </button>
          <Select
            label={t("comp.accessory")}
            value={comp.accessory.type}
            options={[
              { value: "thumbnail", label: t("comp.thumbnail") },
              { value: "button", label: t("comp.button") },
            ]}
            onChange={(v) =>
              update((c) => {
                if (c.kind !== "section") return;
                c.accessory =
                  v === "button"
                    ? { type: "button", button: newButton() }
                    : { type: "thumbnail", thumbnail: { url: "", description: "", spoiler: false } };
              })
            }
          />
          {comp.accessory.type === "thumbnail" ? (
            <div className="stack">
              <TextInput
                label={t("comp.url")}
                value={comp.accessory.thumbnail.url}
                placeholder="https://"
                onChange={(v) => update((c) => void (c.kind === "section" && c.accessory.type === "thumbnail" && (c.accessory.thumbnail.url = v)))}
              />
              <TextInput
                label={t("comp.description")}
                value={comp.accessory.thumbnail.description}
                onChange={(v) => update((c) => void (c.kind === "section" && c.accessory.type === "thumbnail" && (c.accessory.thumbnail.description = v)))}
              />
              <Toggle
                label={t("comp.spoiler")}
                checked={comp.accessory.thumbnail.spoiler}
                onChange={(v) => update((c) => void (c.kind === "section" && c.accessory.type === "thumbnail" && (c.accessory.thumbnail.spoiler = v)))}
              />
            </div>
          ) : (
            <ButtonEditor
              button={comp.accessory.button}
              update={(fn) => update((c) => c.kind === "section" && c.accessory.type === "button" && fn(c.accessory.button))}
            />
          )}
        </div>
      );

    case "gallery":
      return (
        <div className="stack">
          {comp.items.map((it, i) => (
            <Collapsible
              key={it.id}
              level={3}
              title={`${t("comp.media")} ${i + 1}`}
              actions={
                <ListActions
                  index={i}
                  length={comp.items.length}
                  onMove={(d) => update((c) => c.kind === "gallery" && moveItem(c.items, i, d))}
                  onRemove={() => update((c) => void (c.kind === "gallery" && c.items.splice(i, 1)))}
                />
              }
            >
              <TextInput label={t("comp.url")} value={it.url} placeholder="https:// | attachment://" onChange={(v) => update((c) => void (c.kind === "gallery" && (c.items[i].url = v)))} />
              <TextInput label={t("comp.description")} value={it.description} onChange={(v) => update((c) => void (c.kind === "gallery" && (c.items[i].description = v)))} />
              <Toggle label={t("comp.spoiler")} checked={it.spoiler} onChange={(v) => update((c) => void (c.kind === "gallery" && (c.items[i].spoiler = v)))} />
            </Collapsible>
          ))}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={comp.items.length >= LIMITS.galleryItems}
            onClick={() => update((c) => void (c.kind === "gallery" && c.items.push({ id: uid(), url: "", description: "", spoiler: false })))}
          >
            <Icon name="plus" /> {t("comp.addItem")}
          </button>
        </div>
      );

    case "file":
      return (
        <div className="stack">
          <TextInput label={t("comp.url")} value={comp.url} hint={t("comp.fileHelp")} onChange={(v) => update((c) => void (c.kind === "file" && (c.url = v)))} />
          <Toggle label={t("comp.spoiler")} checked={comp.spoiler} onChange={(v) => update((c) => void (c.kind === "file" && (c.spoiler = v)))} />
        </div>
      );

    case "separator":
      return (
        <div className="stack">
          <Toggle label={t("comp.divider")} checked={comp.divider} onChange={(v) => update((c) => void (c.kind === "separator" && (c.divider = v)))} />
          <Select
            label={t("comp.spacing")}
            value={comp.spacing}
            options={[
              { value: 1, label: t("comp.small") },
              { value: 2, label: t("comp.large") },
            ]}
            onChange={(v) => update((c) => void (c.kind === "separator" && (c.spacing = v)))}
          />
        </div>
      );

    case "container":
      return (
        <div className="stack">
          <ColorInput label={t("comp.accent")} value={comp.accentColor} onChange={(v) => update((c) => void (c.kind === "container" && (c.accentColor = v)))} />
          <Toggle label={t("comp.spoiler")} checked={comp.spoiler} onChange={(v) => update((c) => void (c.kind === "container" && (c.spoiler = v)))} />
          <div className="nested">
            <p className="section-label">{t("comp.children")}</p>
            <ComponentList
              items={comp.children}
              kinds={CHILD_KINDS}
              update={(fn) => update((c) => c.kind === "container" && fn(c.children as TopComponent[]))}
            />
          </div>
        </div>
      );

    case "raw":
      return <RawEditor json={comp.json} onChange={(v) => update((c) => void (c.kind === "raw" && (c.json = v)))} />;
  }
}

function AddMenu({ kinds, onAdd, disabled }: { kinds: TopComponent["kind"][]; onAdd: (k: TopComponent["kind"]) => void; disabled?: boolean }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<TopComponent["kind"]>(kinds[0]);
  return (
    <div className="row">
      <select className="input input-sm" value={kind} onChange={(e) => setKind(e.target.value as TopComponent["kind"])}>
        {kinds.map((k) => (
          <option key={k} value={k}>
            {t(KIND_LABEL[k])}
          </option>
        ))}
      </select>
      <button type="button" className="btn btn-secondary btn-sm" disabled={disabled} onClick={() => onAdd(kind)}>
        <Icon name="plus" /> {t("components.add")}
      </button>
    </div>
  );
}

function ComponentList({
  items,
  kinds,
  update,
  disabled,
}: {
  items: TopComponent[];
  kinds: TopComponent["kind"][];
  update: Update<TopComponent[]>;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="stack">
      {items.map((comp, i) => (
        <Collapsible
          key={comp.id}
          level={2}
          title={t(KIND_LABEL[comp.kind])}
          accent={comp.kind === "container" && comp.accentColor !== null ? `#${comp.accentColor.toString(16).padStart(6, "0")}` : undefined}
          actions={
            <ListActions
              index={i}
              length={items.length}
              onMove={(d) => update((list) => moveItem(list, i, d))}
              onDuplicate={() => update((list) => void list.splice(i + 1, 0, cloneWithNewIds(comp)))}
              onRemove={() => update((list) => void list.splice(i, 1))}
            />
          }
        >
          <ComponentBody comp={comp} update={(fn) => update((list) => fn(list[i]))} />
        </Collapsible>
      ))}
      <AddMenu kinds={kinds} disabled={disabled} onAdd={(k) => update((list) => void list.push(newComponent(k)))} />
    </div>
  );
}

/** Composants d'un message : boutons seuls en mode classique, arbre complet en Components V2. */
export function ComponentsEditor({ message, update }: { message: Message; update: Update<Message> }) {
  const { t } = useI18n();

  if (!message.componentsV2) {
    const rows = message.components;
    return (
      <Collapsible
        title={t("components.buttonsTitle")}
        level={2}
        defaultOpen={rows.length > 0}
        badge={<span className="badge">{rows.length}/{LIMITS.actionRowsClassic}</span>}
      >
        <p className="hint">{t("components.limitHelp")}</p>
        <ComponentList
          items={rows}
          kinds={["actionRow", "raw"]}
          disabled={rows.length >= LIMITS.actionRowsClassic}
          update={(fn) => update((m) => fn(m.components))}
        />
      </Collapsible>
    );
  }

  const { count, text } = countV2(message.components);
  return (
    <Collapsible
      title={t("components.title")}
      level={2}
      badge={
        <span className={`badge${count > LIMITS.v2Components || text > LIMITS.v2Text ? " over" : ""}`}>
          {count}/{LIMITS.v2Components} · {text}/{LIMITS.v2Text}
        </span>
      }
    >
      <ComponentList items={message.components} kinds={TOP_KINDS} update={(fn) => update((m) => fn(m.components))} />
    </Collapsible>
  );
}
