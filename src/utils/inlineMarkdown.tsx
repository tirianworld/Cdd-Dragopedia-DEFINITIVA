import React from "react";

/**
 * Safely renders inline Markdown (*italic*, _italic_, **bold**, __bold__, ***bold italic***)
 * and basic inline HTML tags (<i>, <em>, <b>, <strong>) into real React elements,
 * eliminating raw asterisks, underscores, or stray tags in article summaries and cards.
 */
export function renderInlineMarkdown(raw: string | null | undefined): React.ReactNode {
  if (!raw) return null;

  // Normalize simple inline HTML tags into Markdown equivalents, strip any remaining tags
  const normalized = raw
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();

  if (!normalized) return null;

  // Match ***bold italic***, **bold**, __bold__, *italic*, or _italic_ (avoiding mid-word underscores)
  const tokenRegex =
    /(\*\*\*[^*]+?\*\*\*|\*\*[^*]+?\*\*|__[^_]+?__|\*[^*\n]+?\*|(?:^|[\s([{"'¿¡])_[^_\n]+?_(?=$|[\s.,;:!?)\]}"']))/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    let full = match[0];
    let start = match.index;

    // Preserve leading space/punctuation captured before _italic_
    if (full.length > 2 && full[1] === "_" && full[0] !== "_") {
      const lead = full[0];
      if (start > lastIndex) {
        nodes.push(normalized.slice(lastIndex, start));
      }
      nodes.push(lead);
      full = full.slice(1);
      start += 1;
    } else if (start > lastIndex) {
      nodes.push(normalized.slice(lastIndex, start));
    }

    if (full.startsWith("***") && full.endsWith("***") && full.length > 6) {
      nodes.push(
        <strong key={`md-${keyIdx++}`} className="font-semibold text-foreground">
          <em className="italic">{full.slice(3, -3)}</em>
        </strong>
      );
    } else if (
      ((full.startsWith("**") && full.endsWith("**")) ||
        (full.startsWith("__") && full.endsWith("__"))) &&
      full.length > 4
    ) {
      nodes.push(
        <strong key={`md-${keyIdx++}`} className="font-semibold text-foreground">
          {full.slice(2, -2)}
        </strong>
      );
    } else if (
      ((full.startsWith("*") && full.endsWith("*")) ||
        (full.startsWith("_") && full.endsWith("_"))) &&
      full.length > 2
    ) {
      nodes.push(
        <em key={`md-${keyIdx++}`} className="italic">
          {full.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(full);
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }

  return nodes.length === 1 ? nodes[0] : nodes;
}
