import { WikiArticle } from "../types";

/**
 * Returns the article's summary if present, otherwise extracts a clean plain-text
 * excerpt from the article's real content (never showing generic boilerplate text).
 */
export function getArticleExcerpt(article: Pick<WikiArticle, "summary" | "content">, maxLen = 180): string {
  const sum = (article.summary || "").trim();
  if (sum) return sum;

  const raw = (article.content || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  if (!raw) return "";
  if (raw.length <= maxLen) return raw;
  const cut = raw.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}
