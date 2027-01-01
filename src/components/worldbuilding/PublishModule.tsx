import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Download, Globe, Upload } from "lucide-react";
import {
  TarotLaunchRequest,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { TarotLogo } from "../TarotLogo";

interface PublishModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onPublishCardToWiki: (card: WorldCard) => Promise<void>;
  onOpenCard: (cardId: string) => void;
  onLaunchTarotAI?: (req: Omit<TarotLaunchRequest, "id">) => void;
}

export function PublishModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onPublishCardToWiki,
  onOpenCard,
  onLaunchTarotAI,
}: PublishModuleProps) {
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const studioCards = workspace.studioCards;
  const publicCount = cards.filter((c) => c.isPublicWiki).length;

  const exportWorkspaceJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `caldo-de-dragon-worldbuilding-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.templates)) {
          setImportNotice("El archivo JSON no corresponde a un respaldo válido del Estudio.");
          return;
        }
        onUpdateWorkspace(() => ({ ...parsed, updatedAt: Date.now() }));
        setImportNotice("Respaldo importado y sincronizado correctamente.");
      } catch {
        setImportNotice("No se pudo leer el archivo JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="h-full overflow-y-auto bg-[#090c12] p-6 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <h2 className="font-heading text-2xl font-bold text-slate-100">
              Publicación en Dracopedia y Respaldos
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Convierte tus tarjetas privadas del estudio en artículos públicos de la wiki sin duplicar tu trabajo.
            </p>
          </div>
          <Link
            to="/dragopedia"
            className="px-4 py-2 text-xs font-semibold bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Ver Wiki Pública</span>
          </Link>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#0e131d] border border-white/10">
            <p className="text-xs text-slate-400">Tarjetas Totales</p>
            <p className="font-heading text-2xl font-bold text-slate-100 tabular-nums mt-1">
              {cards.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0e131d] border border-white/10">
            <p className="text-xs text-slate-400">Visibles en Wiki</p>
            <p className="font-heading text-2xl font-bold text-[#6ee7e0] tabular-nums mt-1">
              {publicCount}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0e131d] border border-white/10">
            <p className="text-xs text-slate-400">Borradores de Estudio</p>
            <p className="font-heading text-2xl font-bold text-[#d4a853] tabular-nums mt-1">
              {studioCards.filter((c) => !c.linkedArticleSlug).length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0e131d] border border-white/10">
            <p className="text-xs text-slate-400">Capítulos y Páginas</p>
            <p className="font-heading text-2xl font-bold text-slate-100 tabular-nums mt-1">
              {workspace.chapters.length + workspace.pages.length}
            </p>
          </div>
        </div>

        {/* Tarot AI Smart Wiki Synchronization */}
        {onLaunchTarotAI && (
          <div className="p-5 rounded-xl bg-[#0e131d] border border-[#d4a853]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <TarotLogo className="w-7 h-7 text-[#d4a853] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-100">
                  Sincronización inteligente con Tarot AI
                </h3>
                <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                  Deja que Tarot AI convierta tarjetas del Estudio en artículos enciclopédicos completos, propague eventos de líneas temporales y diplomacia a artículos existentes o audite contradicciones contra Dragopedia.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onLaunchTarotAI({ mode: "sync_cards", autoRun: true })}
                className="px-3 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Convertir tarjetas con Tarot AI
              </button>
              <button
                type="button"
                onClick={() => onLaunchTarotAI({ mode: "propagate_lore", autoRun: true })}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Propagar lore a la Wiki
              </button>
              <button
                type="button"
                onClick={() => onLaunchTarotAI({ mode: "audit_canon", autoRun: true })}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Auditar canon
              </button>
            </div>
          </div>
        )}

        {/* Studio Cards Queue to Publish to Dracopedia */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Tarjetas creadas en Modo Worldbuilding
          </h3>
          <div className="border border-white/10 rounded-xl overflow-hidden bg-[#0e131d]">
            {studioCards.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Crea tarjetas nuevas en el módulo "Tarjetas" para publicarlas aquí directamente en Dragopedia.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0b0f17] text-[11px] font-medium text-slate-400">
                    <th className="py-2.5 px-4">Tarjeta</th>
                    <th className="py-2.5 px-4">Tipo</th>
                    <th className="py-2.5 px-4">Estado Wiki</th>
                    <th className="py-2.5 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {studioCards.map((card) => (
                    <tr key={card.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenCard(card.id)}
                          className="font-medium text-slate-100 hover:text-[#6ee7e0] cursor-pointer text-left"
                        >
                          {card.title}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-slate-400">{card.subtitle || card.typeId}</td>
                      <td className="py-3 px-4">
                        {card.linkedArticleSlug ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            <span>Publicado en Dracopedia</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Privado en Estudio</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {card.linkedArticleSlug ? (
                          <div className="inline-flex items-center gap-3">
                            {onLaunchTarotAI && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLaunchTarotAI({
                                    mode: "enrich_linked_article",
                                    focusCardId: card.id,
                                    autoRun: true,
                                  })
                                }
                                className="text-[#d4a853] hover:underline cursor-pointer"
                              >
                                Actualizar con Tarot AI
                              </button>
                            )}
                            <Link
                              to={`/articulo/${card.linkedArticleSlug}`}
                              className="inline-flex items-center gap-1 text-[#6ee7e0] hover:underline"
                            >
                              <span>Abrir artículo</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {onLaunchTarotAI && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLaunchTarotAI({
                                    mode: "card_to_wiki_article",
                                    focusCardId: card.id,
                                    autoRun: true,
                                  })
                                }
                                className="px-2.5 py-1.5 bg-[#d4a853]/15 hover:bg-[#d4a853]/25 border border-[#d4a853]/35 text-[#f2cf7e] font-medium rounded-md cursor-pointer"
                              >
                                Redactar con Tarot AI
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={publishingId === card.id}
                              onClick={async () => {
                                setPublishingId(card.id);
                                try {
                                  await onPublishCardToWiki(card);
                                } finally {
                                  setPublishingId(null);
                                }
                              }}
                              className="px-3 py-1.5 bg-[#6ee7e0] hover:bg-[#91f2ec] text-[#07090f] font-semibold rounded-md cursor-pointer disabled:opacity-50"
                            >
                              {publishingId === card.id ? "Publicando..." : "Publicar en Wiki"}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Local-First JSON Export & Import */}
        <div className="p-6 rounded-xl bg-[#0e131d] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-100">
              Respaldo Local-First (JSON completo)
            </h3>
            <p className="text-xs text-slate-400 max-w-xl">
              Todos tus cambios se guardan al instante en este navegador y se sincronizan con el servidor. También puedes descargar o restaurar una copia íntegra en formato JSON.
            </p>
            {importNotice && <p className="text-xs text-[#6ee7e0] pt-1">{importNotice}</p>}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportWorkspaceJson}
              className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON</span>
            </button>
            <label className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Importar JSON</span>
              <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
