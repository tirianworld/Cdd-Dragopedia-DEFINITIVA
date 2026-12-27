import React from "react";
import {
  BookOpen,
  Compass,
  Flame,
  Gem,
  Languages,
  MapPin,
  Scroll,
  Shield,
  Sparkles,
  Swords,
  User,
  Wand2,
  X,
} from "lucide-react";
import { CardTemplate } from "../../types/worldbuilding";

interface TemplatePickerModalProps {
  open: boolean;
  templates: CardTemplate[];
  onClose: () => void;
  onSelectTemplate: (templateId: string) => void;
}

export function getTemplateIcon(iconName: string) {
  switch (iconName) {
    case "user":
      return User;
    case "map-pin":
      return MapPin;
    case "shield":
      return Shield;
    case "gem":
      return Gem;
    case "sparkles":
      return Sparkles;
    case "flame":
      return Flame;
    case "wand":
      return Wand2;
    case "swords":
      return Swords;
    case "languages":
      return Languages;
    case "scroll":
      return Scroll;
    case "compass":
      return Compass;
    case "book":
      return BookOpen;
    default:
      return BookOpen;
  }
}

export function TemplatePickerModal({
  open,
  templates,
  onClose,
  onSelectTemplate,
}: TemplatePickerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Seleccionar plantilla de artículo"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#13151c] border border-white/12 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 bg-[#0f1117] flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-mono text-[#d4a853]">Forja de Entidades · Plantillas Estructuradas</p>
            <h2 className="font-heading text-lg font-bold text-slate-50">
              Crear nuevo artículo o tarjeta
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de plantillas"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Grid of Archetype Templates */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {templates.map((tpl) => {
            const Icon = getTemplateIcon(tpl.icon);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onSelectTemplate(tpl.id);
                  onClose();
                }}
                className="group text-left p-4 rounded-xl bg-[#181b24] hover:bg-[#1f2330] border border-white/10 hover:border-[#d4a853]/50 transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-white/10 bg-[#0e1016]"
                    style={{ color: tpl.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100 group-hover:text-white truncate">
                      {tpl.name}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500">
                      {tpl.fields.length} campos estructurados
                    </p>
                  </div>
                </div>
                {tpl.promptHint && (
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {tpl.promptHint}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
