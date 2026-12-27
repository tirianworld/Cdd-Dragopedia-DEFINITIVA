import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckSquare,
  Lightbulb,
  Plus,
  Trash2,
} from "lucide-react";
import {
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";

interface PromptsModuleProps {
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

interface PromptDef {
  id: string;
  category: string;
  templateId: string;
  title: string;
  question: string;
}

const WORLDBUILDING_PROMPTS: PromptDef[] = [
  {
    id: "pr-1",
    category: "Cultura y Sociedad",
    templateId: "tradicion",
    title: "Rito de Mayoría de Edad",
    question: "¿Qué prueba, ceremonia o juramento marca el paso a la edad adulta en el reino principal?",
  },
  {
    id: "pr-2",
    category: "Cultura y Sociedad",
    templateId: "idioma",
    title: "Expresión Intraducible",
    question: "¿Qué proverbio o palabra de tu universo solo entienden los nativos y qué revela sobre su historia?",
  },
  {
    id: "pr-3",
    category: "Magia y Cosmología",
    templateId: "hechizo_tech",
    title: "El Precio del Maná",
    question: "¿Qué secuela física, mental o ambiental deja canalizar demasiada energía primordial de golpe?",
  },
  {
    id: "pr-4",
    category: "Magia y Cosmología",
    templateId: "objeto",
    title: "Reliquia Prohibida",
    question: "¿Qué artefacto fue sellado tras un desastre y quién sospecha dónde se oculta su llave?",
  },
  {
    id: "pr-5",
    category: "Geopolítica",
    templateId: "faccion",
    title: "El Poder Tras el Trono",
    question: "¿Qué gremio mercantil, orden arcana o casa noble influye en las leyes sin ostentar la corona?",
  },
  {
    id: "pr-6",
    category: "Geopolítica",
    templateId: "conflicto",
    title: "La Frontera Disputada",
    question: "¿Qué paso montañoso, puerto o santuario ha cambiado de manos tres veces en el último siglo?",
  },
  {
    id: "pr-7",
    category: "Historia y Mitos",
    templateId: "deidad",
    title: "Mito de la Creación Contradictorio",
    question: "¿En qué discrepan dos pueblos distintos sobre el origen de los dragones o de los planos?",
  },
  {
    id: "pr-8",
    category: "Historia y Mitos",
    templateId: "documento",
    title: "La Crónica Censurada",
    question: "¿Qué página de la historia fue borrada de los archivos oficiales y quién conserva una copia?",
  },
  {
    id: "pr-9",
    category: "Economía",
    templateId: "lugar",
    title: "Ruta Comercial Vital",
    question: "¿Qué recurso escaso sostiene la riqueza de tu capital y qué ocurriría si se cortara su suministro?",
  },
  {
    id: "pr-10",
    category: "Economía",
    templateId: "vehiculo",
    title: "Transporte Legendario",
    question: "¿Cómo cruzan los viajeros las zonas más peligrosas entre continentes o planos?",
  },
  {
    id: "pr-11",
    category: "Campaña RPG",
    templateId: "personaje",
    title: "Aliado con Agenda Oculta",
    question: "¿Qué PNJ ayuda sinceramente a los héroes hoy, pero tendrá que oponerse a ellos al final del arco?",
  },
  {
    id: "pr-12",
    category: "Campaña RPG",
    templateId: "criatura",
    title: "Depredador Ápex del Bioma",
    question: "¿Qué criatura temen incluso los cazadores veteranos y qué señales anuncian su cercanía?",
  },
];

export function PromptsModule({
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: PromptsModuleProps) {
  const [catFilter, setCatFilter] = useState<string>("Todas");
  const [activePromptId, setActivePromptId] = useState<string>(WORLDBUILDING_PROMPTS[0].id);
  const [todoText, setTodoText] = useState("");
  const [todoCategory, setTodoCategory] = useState("Lore");

  const categories = useMemo(
    () => ["Todas", ...Array.from(new Set(WORLDBUILDING_PROMPTS.map((p) => p.category)))],
    []
  );

  const filteredPrompts = useMemo(
    () =>
      catFilter === "Todas"
        ? WORLDBUILDING_PROMPTS
        : WORLDBUILDING_PROMPTS.filter((p) => p.category === catFilter),
    [catFilter]
  );

  const completedCount = useMemo(
    () =>
      WORLDBUILDING_PROMPTS.filter((p) => workspace.promptAnswers?.[p.id]?.completed).length,
    [workspace.promptAnswers]
  );

  const activePrompt =
    WORLDBUILDING_PROMPTS.find((p) => p.id === activePromptId) || WORLDBUILDING_PROMPTS[0];
  const currentAnswer = workspace.promptAnswers?.[activePrompt.id];

  const updateAnswer = (response: string, completed?: boolean) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      promptAnswers: {
        ...(prev.promptAnswers || {}),
        [activePrompt.id]: {
          promptId: activePrompt.id,
          response,
          linkedCardId: prev.promptAnswers?.[activePrompt.id]?.linkedCardId,
          completed: completed !== undefined ? completed : response.trim().length > 15,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const promotePromptToCard = () => {
    const text = currentAnswer?.response?.trim();
    if (!text) return;
    const now = new Date().toISOString();
    const newCard: WorldCard = {
      id: generateId("card"),
      title: activePrompt.title,
      typeId: activePrompt.templateId,
      subtitle: activePrompt.category,
      summary: text.slice(0, 140),
      body: text,
      visibility: "public",
      fields: {},
      tags: ["prompt", activePrompt.category.toLowerCase()],
      isPublicWiki: false,
      source: "studio",
      createdAt: now,
      updatedAt: now,
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      studioCards: [newCard, ...prev.studioCards],
      promptAnswers: {
        ...(prev.promptAnswers || {}),
        [activePrompt.id]: {
          promptId: activePrompt.id,
          response: text,
          linkedCardId: newCard.id,
          completed: true,
          updatedAt: now,
        },
      },
    }));
    onOpenCard(newCard.id);
  };

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoText.trim()) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      todos: [
        { id: generateId("todo"), text: todoText.trim(), category: todoCategory, done: false },
        ...(prev.todos || []),
      ],
    }));
    setTodoText("");
  };

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0 overflow-hidden">
      {/* Left: Challenge Prompts & Writing Workbench */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* Progress Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#0b0f17] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-50">
                Reto de Worldbuilding · Prompts Estructurados
              </h2>
              <p className="text-xs text-slate-400">
                Responde preguntas clave para profundizar tu universo y conviértelas en tarjetas canónicas con un clic.
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-mono tabular-nums font-bold text-[#d4a853]">
                {completedCount} / {WORLDBUILDING_PROMPTS.length} completados
              </p>
              <div className="w-40 h-1.5 bg-white/10 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-[#d4a853] transition-all"
                  style={{ width: `${Math.round((completedCount / WORLDBUILDING_PROMPTS.length) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  catFilter === cat
                    ? "bg-[#1a2436] text-white"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Prompts List + Active Answer Editor */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-white/10 overflow-y-auto p-4 space-y-2">
            {filteredPrompts.map((pr) => {
              const ans = workspace.promptAnswers?.[pr.id];
              const isSel = pr.id === activePrompt.id;
              return (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setActivePromptId(pr.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    isSel
                      ? "bg-[#172235] border-[#d4a853]/50"
                      : "bg-[#0e131d] border-white/10 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>{pr.category}</span>
                    {ans?.completed && (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <Check className="w-3 h-3" />
                        <span>Respondido</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-100 mt-1">{pr.title}</p>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{pr.question}</p>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-7 overflow-y-auto p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#d4a853]">
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>{activePrompt.category}</span>
              </div>
              <h3 className="font-heading text-2xl font-bold text-slate-50">{activePrompt.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{activePrompt.question}</p>
            </div>

            <textarea
              rows={9}
              value={currentAnswer?.response || ""}
              onChange={(e) => updateAnswer(e.target.value)}
              placeholder="Desarrolla tu respuesta aquí. Luego podrás transformarla directamente en una tarjeta estructurada de tu mundo..."
              className="w-full px-4 py-3 bg-[#0e131d] border border-white/10 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed resize-y focus:outline-none focus:ring-1 focus:ring-[#d4a853]/50"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(currentAnswer?.completed)}
                  onChange={(e) => updateAnswer(currentAnswer?.response || "", e.target.checked)}
                  className="rounded border-white/20 bg-[#090c12]"
                />
                <span>Marcar reto como completado</span>
              </label>

              <div className="flex items-center gap-2">
                {currentAnswer?.linkedCardId ? (
                  <button
                    type="button"
                    onClick={() => onOpenCard(currentAnswer.linkedCardId!)}
                    className="h-9 px-4 bg-[#6ee7e0] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Abrir Tarjeta Creada</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!currentAnswer?.response?.trim()}
                    onClick={promotePromptToCard}
                    className="h-9 px-4 bg-[#d4a853] hover:bg-[#e3ba68] disabled:opacity-40 text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Crear Tarjeta desde Respuesta</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: World To-Do Manager */}
      <aside className="w-full lg:w-88 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0b0f17] overflow-y-auto p-5 space-y-4 shrink-0">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-sm font-bold text-slate-100 inline-flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#6ee7e0]" />
            <span>Tareas del Mundo</span>
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {(workspace.todos || []).filter((t) => t.done).length}/{(workspace.todos || []).length}
          </span>
        </div>

        <form onSubmit={addTodo} className="space-y-2 p-3.5 rounded-xl bg-[#090c12] border border-white/10">
          <input
            type="text"
            value={todoText}
            onChange={(e) => setTodoText(e.target.value)}
            placeholder="Pendiente de lore o campaña..."
            className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
          />
          <div className="flex items-center gap-2">
            <select
              value={todoCategory}
              onChange={(e) => setTodoCategory(e.target.value)}
              className="flex-1 h-8 px-2 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-200"
            >
              <option>Lore</option>
              <option>Mapas</option>
              <option>Diplomacia</option>
              <option>Calendario</option>
              <option>Campaña RPG</option>
            </select>
            <button
              type="submit"
              className="h-8 px-3 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold cursor-pointer"
            >
              Añadir
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {(workspace.todos || []).map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-lg bg-[#0e131d] border border-white/10 flex items-start justify-between gap-2.5"
            >
              <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer flex-1 min-w-0">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() =>
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      todos: prev.todos.map((t) =>
                        t.id === item.id ? { ...t, done: !t.done } : t
                      ),
                    }))
                  }
                  className="mt-0.5 rounded border-white/20 bg-[#090c12]"
                />
                <div className="min-w-0">
                  <p className={item.done ? "line-through text-slate-500" : "text-slate-100"}>
                    {item.text}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 mt-0.5">{item.category}</p>
                </div>
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateWorkspace((prev) => ({
                    ...prev,
                    todos: prev.todos.filter((t) => t.id !== item.id),
                  }))
                }
                aria-label="Eliminar tarea"
                className="text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
