"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*[^*]+\*|https?:\/\/[^\s)]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[var(--text-primary)]">
          {renderInline(token.slice(2, -2))}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--accent-gold)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        tokens.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[var(--accent-gold)] underline underline-offset-2 hover:text-[var(--text-primary)]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic text-[var(--text-secondary)]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("http://") || token.startsWith("https://")) {
      tokens.push(
        <a
          key={key++}
          href={token}
          target="_blank"
          rel="noreferrer"
          className="break-all font-medium text-[var(--accent-gold)] underline underline-offset-2 hover:text-[var(--text-primary)]"
        >
          {token}
        </a>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function isTableSeparator(line: string): boolean {
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(line.trim());
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function toProxiedImageSrc(url: string): string {
  if (url.startsWith("data:image/") || url.startsWith("/api/image-proxy")) return url;
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}

export function MarkdownRenderer({
  content,
  onOpenImage,
}: {
  content: string;
  onOpenImage?: (src: string, title: string) => void;
}) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Standalone safe HTTPS Markdown image: ![alt](https://...) OR standalone direct image URL (https://...jpg|png|webp)
    const imgMatch =
      trimmed.match(/^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/) ||
      trimmed.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+\.(?:jpe?g|png|webp)(?:\?[^\s)]*)?)\)$/i) ||
      trimmed.match(/^(https:\/\/[^\s)]+\.(?:jpe?g|png|webp)(?:\?[^\s)]*)?)$/i);
    if (imgMatch) {
      const altText = imgMatch.length >= 3 ? imgMatch[1] || "Image" : "Image";
      const rawImgUrl = imgMatch.length >= 3 ? imgMatch[2] : imgMatch[1];
      const proxied = toProxiedImageSrc(rawImgUrl);
      blocks.push(
        <figure
          key={blockKey++}
          className="my-3 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]"
        >
          <button
            type="button"
            onClick={() => onOpenImage?.(proxied, altText)}
            className="block w-full text-left"
          >
            <img
              src={proxied}
              alt={altText}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const fig = e.currentTarget.closest("figure");
                if (fig) fig.style.display = "none";
              }}
              className="max-h-[380px] w-full object-cover transition duration-200 hover:scale-[1.01]"
            />
          </button>
          {altText && altText !== "Image" && (
            <figcaption className="px-3 py-1.5 text-[11.5px] text-[var(--text-secondary)]">
              {altText}
            </figcaption>
          )}
        </figure>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(
        <pre
          key={blockKey++}
          className="my-3 overflow-x-auto rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={blockKey++}
          className="my-3 overflow-x-auto rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)]"
        >
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="border-b border-[var(--border-main)] px-3 py-2">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-main)] text-[var(--text-primary)]">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="align-top">
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 leading-relaxed">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const styles =
        level === 1
          ? "mt-1 mb-2.5 text-[16px] font-bold tracking-tight text-[var(--text-primary)]"
          : level === 2
            ? "mt-4 mb-2 border-b border-[var(--border-main)] pb-1 text-[14px] font-bold tracking-tight text-[var(--text-primary)]"
            : "mt-3 mb-1.5 text-[13px] font-semibold text-[var(--text-primary)]";
      blocks.push(
        <div key={blockKey++} className={styles}>
          {renderInline(text)}
        </div>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={blockKey++}
          className="my-3 rounded-r-xl border-l-2 border-[var(--accent-gold)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul
          key={blockKey++}
          className="my-2 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[var(--text-primary)]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={blockKey++}
          className="my-2 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-[var(--text-primary)]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={blockKey++} className="my-4 border-[var(--border-main)]" />);
      i++;
      continue;
    }

    const paraLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith(">") &&
      !lines[i].trim().startsWith("```") &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={blockKey++} className="my-2 text-[13px] leading-relaxed text-[var(--text-primary)]">
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="space-y-0.5">{blocks}</div>;
}
