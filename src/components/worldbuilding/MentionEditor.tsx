import React, { useMemo, useRef, useState } from "react";
import { WorldCard } from "../../types/worldbuilding";
import { MENTION_REGEX } from "../../utils/worldbuildingStore";
import { AtSign } from "lucide-react";

interface RichMentionTextProps {
  text: string;
  cards: WorldCard[];
  onOpenCard: (cardId: string) => void;
  className?: string;
}

/**
 * Renders text containing [[card:id|FallbackLabel]] mentions.
 * Dynamically resolves the LIVE card title so renaming a card updates all mentions automatically.
 */
export function RichMentionText({ text, cards, onOpenCard, className = "" }: RichMentionTextProps) {
  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const lines = (text || "").split("\n");

  return (
    <div className={`space-y-3 leading-relaxed ${className}`}>
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={lineIdx} className="h-2" />;
        }
        const parts: React.ReactNode[] = [];
        const regex = new RegExp(MENTION_REGEX.source, "g");
        let lastIndex = 0;
        let match: RegExpExecArray | null;

        while ((match = regex.exec(line)) !== null) {
          if (match.index > lastIndex) {
            parts.push(line.slice(lastIndex, match.index));
          }
          const cardId = match[1];
          const fallbackTitle = match[2];
          const liveCard = cardMap.get(cardId);
          const resolvedTitle = liveCard ? liveCard.title : fallbackTitle;

          parts.push(
            <button
              key={`${lineIdx}-${match.index}`}
              type="button"
              onClick={() => onOpenCard(cardId)}
              title={liveCard ? `Abrir tarjeta: ${liveCard.title}` : `Referencia: ${fallbackTitle}`}
              className={`inline-flex items-baseline gap-0.5 font-medium underline decoration-1 underline-offset-4 transition-colors cursor-pointer ${
                liveCard
                  ? "text-[#6ee7e0] decoration-[#6ee7e0]/50 hover:text-white hover:decoration-[#6ee7e0]"
                  : "text-amber-300/80 decoration-amber-400/50 hover:text-amber-200"
              }`}
            >
              <span>@{resolvedTitle}</span>
            </button>
          );
          lastIndex = regex.lastIndex;
        }

        if (lastIndex < line.length) {
          parts.push(line.slice(lastIndex));
        }

        return (
          <p key={lineIdx} className="text-slate-200/95">
            {parts}
          </p>
        );
      })}
    </div>
  );
}

interface MentionEditorProps {
  value: string;
  onChange: (next: string) => void;
  cards: WorldCard[];
  placeholder?: string;
  rows?: number;
  className?: string;
}

/**
 * Textarea with live @mention autocomplete that inserts dynamic [[card:id|Title]] links.
 */
export function MentionEditor({
  value,
  onChange,
  cards,
  placeholder = "Escribe aquí... Usa @ para mencionar cualquier tarjeta o artículo",
  rows = 8,
  className = "",
}: MentionEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mentionState, setMentionState] = useState<{
    startIndex: number;
    query: string;
    activeIdx: number;
  } | null>(null);

  const suggestions = useMemo(() => {
    if (!mentionState) return [];
    const q = mentionState.query.toLowerCase().trim();
    const list = q
      ? cards.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            (c.subtitle || "").toLowerCase().includes(q)
        )
      : cards;
    return list.slice(0, 8);
  }, [mentionState, cards]);

  const detectMention = (text: string, cursorPos: number) => {
    const beforeCursor = text.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([^\s@\[\]]{0,32})$/);
    if (match) {
      const query = match[1];
      const startIndex = cursorPos - query.length - 1;
      setMentionState({ startIndex, query, activeIdx: 0 });
    } else {
      setMentionState(null);
    }
  };

  const insertMention = (card: WorldCard) => {
    if (!mentionState) return;
    const el = textareaRef.current;
    const cursorPos = el ? el.selectionStart : value.length;
    const token = `[[card:${card.id}|${card.title}]] `;
    const next = value.slice(0, mentionState.startIndex) + token + value.slice(cursorPos);
    onChange(next);
    setMentionState(null);

    requestAnimationFrame(() => {
      if (el) {
        const nextPos = mentionState.startIndex + token.length;
        el.focus();
        el.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!mentionState || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setMentionState((prev) =>
        prev ? { ...prev, activeIdx: (prev.activeIdx + 1) % suggestions.length } : null
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setMentionState((prev) =>
        prev
          ? { ...prev, activeIdx: (prev.activeIdx - 1 + suggestions.length) % suggestions.length }
          : null
      );
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      const target = suggestions[mentionState.activeIdx];
      if (target) insertMention(target);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setMentionState(null);
    }
  };

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        rows={rows}
        onChange={(e) => {
          const nextVal = e.target.value;
          onChange(nextVal);
          detectMention(nextVal, e.target.selectionStart);
        }}
        onClick={(e) => {
          const el = e.currentTarget;
          detectMention(el.value, el.selectionStart);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`w-full bg-[#090c12] border border-white/10 focus:border-[#6ee7e0]/60 focus:outline-none rounded-lg px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed resize-y ${className}`}
      />

      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <AtSign className="w-3.5 h-3.5 text-[#6ee7e0]" />
          <span>Escribe @ seguido de un nombre para insertar una mención dinámica</span>
        </span>
        <span className="font-mono tabular-nums">{value.length} caracteres</span>
      </div>

      {mentionState && suggestions.length > 0 && (
        <div className="absolute left-2 bottom-10 z-40 w-80 max-h-64 overflow-y-auto bg-[#131a26] border border-white/15 rounded-lg shadow-2xl py-1">
          <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-white/10">
            Mencionar tarjeta ({suggestions.length})
          </div>
          {suggestions.map((card, idx) => (
            <button
              key={card.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                insertMention(card);
              }}
              className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                idx === mentionState.activeIdx
                  ? "bg-[#1d283b] text-white"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span className="font-medium truncate">{card.title}</span>
              <span className="text-[11px] text-slate-400 shrink-0 truncate max-w-[110px]">
                {card.subtitle || card.typeId}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
