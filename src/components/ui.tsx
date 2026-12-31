"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

export type Update<T> = (fn: (draft: T) => void) => void;

/* ---------------- Icônes ---------------- */

const paths = {
  up: "M12 8l-6 6 1.4 1.4L12 10.8l4.6 4.6L18 14z",
  down: "M12 16l6-6-1.4-1.4L12 13.2 7.4 8.6 6 10z",
  copy: "M16 1H4a2 2 0 00-2 2v14h2V3h12V1zm3 4H8a2 2 0 00-2 2v14a2 2 0 002 2h11a2 2 0 002-2V7a2 2 0 00-2-2zm0 16H8V7h11v14z",
  trash: "M6 19a2 2 0 002 2h8a2 2 0 002-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",
  chevron: "M7 10l5 5 5-5z",
  plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  close: "M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z",
  link: "M10.6 13.4a1 1 0 010-1.4l3-3a1 1 0 111.4 1.4l-3 3a1 1 0 01-1.4 0zM8.5 19.5a3.5 3.5 0 01-2.5-6l2-2 1.4 1.4-2 2a1.5 1.5 0 002.1 2.1l2-2 1.4 1.4-2 2a3.5 3.5 0 01-2.4 1.1zm8-6.6l-1.4-1.4 2-2a1.5 1.5 0 00-2.1-2.1l-2 2-1.4-1.4 2-2a3.5 3.5 0 015 5z",
  send: "M2 21l21-9L2 3v7l15 2-15 2z",
  external: "M14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3h-7zm5 16H5V5h7V3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7h-2v7z",
  edit: "M3 17.3V21h3.7L17.8 9.9l-3.7-3.7L3 17.3zM20.7 7a1 1 0 000-1.4l-2.3-2.3a1 1 0 00-1.4 0l-1.8 1.8 3.7 3.7L20.7 7z",
  eye: "M12 5C7 5 2.7 8.1 1 12.5 2.7 16.9 7 20 12 20s9.3-3.1 11-7.5C21.3 8.1 17 5 12 5zm0 12.5a5 5 0 110-10 5 5 0 010 10zm0-8a3 3 0 100 6 3 3 0 000-6z",
  code: "M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z",
  more: "M6 10a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z",
  file: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm4 18H6V4h7v5h5v11z",
};

export function Icon({ name, size = 16 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d={paths[name]} />
    </svg>
  );
}

/* ---------------- Champs ---------------- */

export function Field({
  label,
  hint,
  counter,
  max,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  counter?: number;
  max?: number;
  children: ReactNode;
  htmlFor?: string;
}) {
  const over = counter !== undefined && max !== undefined && counter > max;
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={htmlFor}>{label}</label>
        {counter !== undefined && max !== undefined && (
          <span className={`counter${over ? " over" : ""}`}>
            {counter}/{max}
          </span>
        )}
      </div>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder,
  max,
  hint,
  type = "text",
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  hint?: ReactNode;
  type?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} counter={max ? value.length : undefined} max={max} htmlFor={id}>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </Field>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  max,
  rows = 4,
  hint,
  mono,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  rows?: number;
  hint?: ReactNode;
  mono?: boolean;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} counter={max ? value.length : undefined} max={max} htmlFor={id}>
      <textarea
        id={id}
        className={`input textarea${mono ? " mono" : ""}`}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`toggle${disabled ? " disabled" : ""}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
      <span>{label}</span>
    </label>
  );
}

export const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");

export function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value === null ? "" : hex(value));
  return (
    <Field label={label}>
      <div className="color-row">
        <input
          type="color"
          className="color-swatch"
          value={value === null ? "#000000" : hex(value)}
          onChange={(e) => onChange(parseInt(e.target.value.slice(1), 16))}
          aria-label={label}
        />
        <input
          className="input"
          value={shown}
          placeholder="#5865F2"
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            const m = v.trim().match(/^#?([0-9a-f]{6})$/i);
            if (m) onChange(parseInt(m[1], 16));
          }}
          onBlur={() => setText(null)}
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
          {t("embed.noColor")}
        </button>
      </div>
    </Field>
  );
}

export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id}>
      <select
        id={id}
        className="input"
        value={String(value)}
        onChange={(e) => {
          const found = options.find((o) => String(o.value) === e.target.value);
          if (found) onChange(found.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/* ---------------- Blocs repliables ---------------- */

export function Collapsible({
  title,
  badge,
  actions,
  defaultOpen = true,
  children,
  accent,
  level = 1,
}: {
  title: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  accent?: string;
  level?: 1 | 2 | 3;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section
      className={`card level-${level}${open ? " open" : ""}${accent ? " has-accent" : ""}`}
      style={accent ? ({ "--accent": accent } as CSSProperties) : undefined}
    >
      <header className="card-head">
        <button type="button" className="card-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="chevron">
            <Icon name="chevron" />
          </span>
          <span className="card-title">{title}</span>
          {badge}
        </button>
        {actions && <div className="card-actions">{actions}</div>}
      </header>
      {open && <div className="card-body">{children}</div>}
    </section>
  );
}

/** Boutons monter / descendre / dupliquer / supprimer pour un élément de liste. */
export function ListActions({
  index,
  length,
  onMove,
  onDuplicate,
  onRemove,
}: {
  index: number;
  length: number;
  onMove: (dir: -1 | 1) => void;
  onDuplicate?: () => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <button type="button" className="icon-btn" title={t("message.moveUp")} disabled={index === 0} onClick={() => onMove(-1)}>
        <Icon name="up" />
      </button>
      <button type="button" className="icon-btn" title={t("message.moveDown")} disabled={index === length - 1} onClick={() => onMove(1)}>
        <Icon name="down" />
      </button>
      {onDuplicate && (
        <button type="button" className="icon-btn" title={t("message.duplicate")} onClick={onDuplicate}>
          <Icon name="copy" />
        </button>
      )}
      <button type="button" className="icon-btn danger" title={t("message.remove")} onClick={onRemove}>
        <Icon name="trash" />
      </button>
    </>
  );
}

/** Opérations de liste à appeler dans un brouillon immer. */
export function moveItem<T>(arr: T[], i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  const [item] = arr.splice(i, 1);
  arr.splice(j, 0, item);
}
