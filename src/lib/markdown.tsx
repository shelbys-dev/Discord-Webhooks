"use client";

// Rendu simplifié du Markdown Discord pour l'aperçu.

import { Fragment, useState, type ReactNode } from "react";

type Ctx = { lang: string; allowHeadings: boolean; key: number };

function Spoiler({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className={`md-spoiler${open ? " open" : ""}`} onClick={() => setOpen(true)}>
      {children}
    </span>
  );
}

function formatTimestamp(unix: number, style: string, lang: string): string {
  const d = new Date(unix * 1000);
  if (Number.isNaN(d.getTime())) return String(unix);
  const loc = lang === "fr" ? "fr-FR" : "en-US";
  switch (style) {
    case "t":
      return d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    case "T":
      return d.toLocaleTimeString(loc);
    case "d":
      return d.toLocaleDateString(loc);
    case "D":
      return d.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
    case "F":
      return d.toLocaleString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
    case "R": {
      const diff = (d.getTime() - Date.now()) / 1000;
      const rtf = new Intl.RelativeTimeFormat(loc, { numeric: "auto" });
      const units: [Intl.RelativeTimeFormatUnit, number][] = [
        ["year", 31536000],
        ["month", 2592000],
        ["day", 86400],
        ["hour", 3600],
        ["minute", 60],
        ["second", 1],
      ];
      for (const [u, sec] of units) if (Math.abs(diff) >= sec || u === "second") return rtf.format(Math.round(diff / sec), u);
      return "";
    }
    default:
      return d.toLocaleString(loc, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
}

type InlineRule = {
  re: RegExp; // doit être « sticky » (y)
  render: (m: RegExpExecArray, ctx: Ctx) => ReactNode;
};

const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined);

const inlineRules: InlineRule[] = [
  { re: /\\([^\w\s])/y, render: (m) => m[1] },
  { re: /``([^]+?)``|`([^`\n]+?)`/y, render: (m) => <code className="md-inline-code">{m[1] ?? m[2]}</code> },
  { re: /<a?:(\w+):(\d+)>/y, render: (m) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="md-emoji" alt={`:${m[1]}:`} src={`https://cdn.discordapp.com/emojis/${m[2]}.webp?size=48`} />
    ) },
  { re: /<t:(-?\d+)(?::([tTdDfFR]))?>/y, render: (m, c) => <span className="md-timestamp">{formatTimestamp(Number(m[1]), m[2] ?? "f", c.lang)}</span> },
  { re: /<@!?(\d+)>/y, render: () => <span className="md-mention">@user</span> },
  { re: /<@&(\d+)>/y, render: () => <span className="md-mention">@role</span> },
  { re: /<#(\d+)>/y, render: () => <span className="md-mention">#channel</span> },
  { re: /<\/([\w -]+):(\d+)>/y, render: (m) => <span className="md-mention">/{m[1]}</span> },
  { re: /@(everyone|here)/y, render: (m) => <span className="md-mention">@{m[1]}</span> },
  { re: /\[([^\]\n]+)\]\(<?(https?:\/\/[^\s)>]+)>?(?:\s+"[^"]*")?\)/y, render: (m, c) => (
      <a href={safeUrl(m[2])} target="_blank" rel="noreferrer noopener">{parseInline(m[1], c)}</a>
    ) },
  { re: /<(https?:\/\/[^\s>]+)>/y, render: (m) => <a href={safeUrl(m[1])} target="_blank" rel="noreferrer noopener">{m[1]}</a> },
  { re: /https?:\/\/[^\s<]+[^<.,:;"')\]\s]/y, render: (m) => <a href={safeUrl(m[0])} target="_blank" rel="noreferrer noopener">{m[0]}</a> },
  { re: /\*\*\*([^]+?)\*\*\*(?!\*)/y, render: (m, c) => <strong><em>{parseInline(m[1], c)}</em></strong> },
  { re: /\*\*([^]+?)\*\*(?!\*)/y, render: (m, c) => <strong>{parseInline(m[1], c)}</strong> },
  { re: /__([^]+?)__(?!_)/y, render: (m, c) => <u>{parseInline(m[1], c)}</u> },
  { re: /\*(?!\s)([^*]+?)\*(?!\*)/y, render: (m, c) => <em>{parseInline(m[1], c)}</em> },
  { re: /_([^_]+?)_(?![\w_])/y, render: (m, c) => <em>{parseInline(m[1], c)}</em> },
  { re: /~~([^]+?)~~/y, render: (m, c) => <s>{parseInline(m[1], c)}</s> },
  { re: /\|\|([^]+?)\|\|/y, render: (m, c) => <Spoiler>{parseInline(m[1], c)}</Spoiler> },
];

const SPECIAL = /[\\`<@[h*_~|]/;

export function parseInline(text: string, ctx: Ctx): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = "";
  let i = 0;
  const flush = () => {
    if (buf) out.push(buf);
    buf = "";
  };
  outer: while (i < text.length) {
    const ch = text[i];
    if (SPECIAL.test(ch)) {
      for (const rule of inlineRules) {
        rule.re.lastIndex = i;
        const m = rule.re.exec(text);
        if (m && m[0].length > 0) {
          flush();
          out.push(<Fragment key={ctx.key++}>{rule.render(m, ctx)}</Fragment>);
          i += m[0].length;
          continue outer;
        }
      }
    }
    if (ch === "\n") {
      flush();
      out.push(<br key={ctx.key++} />);
    } else {
      buf += ch;
    }
    i++;
  }
  flush();
  return out;
}

/** Rendu complet (blocs + inline). */
export function Markdown({ text, lang, headings = true }: { text: string; lang: string; headings?: boolean }) {
  const ctx: Ctx = { lang, allowHeadings: headings, key: 0 };
  return <>{parseBlocks(text, ctx)}</>;
}

export function parseBlocks(text: string, ctx: Ctx): ReactNode[] {
  const out: ReactNode[] = [];
  const lines = text.split("\n");
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      out.push(<Fragment key={ctx.key++}>{parseInline(para.join("\n"), ctx)}</Fragment>);
      para = [];
    }
  };
  const pushBlock = (node: ReactNode) => {
    if (para.length) {
      flushPara();
    }
    out.push(node);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Bloc de code
    const fence = line.match(/^```(\w*)\s*(.*)$/);
    if (fence) {
      const body: string[] = [];
      let rest = fence[2];
      let closed = false;
      if (rest.endsWith("```")) {
        body.push(rest.slice(0, -3));
        closed = true;
      } else {
        if (rest) body.push(fence[1] ? rest : rest);
        let j = i + 1;
        for (; j < lines.length; j++) {
          const idx = lines[j].indexOf("```");
          if (idx >= 0) {
            body.push(lines[j].slice(0, idx));
            rest = lines[j].slice(idx + 3);
            closed = true;
            break;
          }
          body.push(lines[j]);
        }
        if (closed) i = j;
      }
      if (closed) {
        pushBlock(
          <pre key={ctx.key++} className="md-codeblock">
            <code>{body.join("\n").replace(/^\n/, "")}</code>
          </pre>,
        );
        continue;
      }
    }

    // Citation multi-lignes
    if (line.startsWith(">>> ")) {
      const quoted = [line.slice(4), ...lines.slice(i + 1)].join("\n");
      pushBlock(
        <blockquote key={ctx.key++} className="md-quote">
          {parseBlocks(quoted, ctx)}
        </blockquote>,
      );
      break;
    }

    // Citation simple (lignes consécutives)
    if (line.startsWith("> ") || line === ">") {
      const quoted: string[] = [];
      while (i < lines.length && (lines[i].startsWith("> ") || lines[i] === ">")) {
        quoted.push(lines[i].slice(2));
        i++;
      }
      i--;
      pushBlock(
        <blockquote key={ctx.key++} className="md-quote">
          {parseBlocks(quoted.join("\n"), ctx)}
        </blockquote>,
      );
      continue;
    }

    // Titres et sous-texte
    const heading = ctx.allowHeadings && line.match(/^(#{1,3}) (.+)$/);
    if (heading) {
      const Tag = (`h${heading[1].length}`) as "h1" | "h2" | "h3";
      pushBlock(<Tag key={ctx.key++} className="md-heading">{parseInline(heading[2], ctx)}</Tag>);
      continue;
    }
    const sub = line.match(/^-# (.+)$/);
    if (sub) {
      pushBlock(<div key={ctx.key++} className="md-subtext">{parseInline(sub[1], ctx)}</div>);
      continue;
    }

    // Listes
    const listMatch = line.match(/^(\s*)([-*]|\d+\.) (.*)$/);
    if (listMatch) {
      const ordered = /\d/.test(listMatch[2]);
      const items: string[] = [];
      const start = ordered ? parseInt(listMatch[2], 10) : undefined;
      while (i < lines.length) {
        const lm = lines[i].match(/^(\s*)([-*]|\d+\.) (.*)$/);
        if (!lm || /\d/.test(lm[2]) !== ordered) break;
        items.push(lm[3]);
        i++;
      }
      i--;
      const lis = items.map((it) => <li key={ctx.key++}>{parseInline(it, ctx)}</li>);
      pushBlock(
        ordered ? (
          <ol key={ctx.key++} className="md-list" start={start}>{lis}</ol>
        ) : (
          <ul key={ctx.key++} className="md-list">{lis}</ul>
        ),
      );
      continue;
    }

    para.push(line);
  }
  flushPara();
  return out;
}
