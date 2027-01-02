import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Sparkles,
  Wand2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  FolderOpen,
  Image as ImageIcon,
  Save,
  BookOpen,
  Shield,
  Swords,
} from "lucide-react";
import type { BestiaryEntryItem, Dnd5eMonster } from "./BestiaryView";
import { ArtGalleryPickerModal } from "./ArtGalleryPickerModal";
import { DownloadsImagePickerModal } from "./DownloadsImagePickerModal";
import { playUiClick, playUiTab } from "../utils/uiSounds";
import { uploadImageToServerAndGitHub, readFileAsDataURL } from "../utils/localImageStorage";

interface BestiaryCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveMonster: (monster: Dnd5eMonster) => Promise<void> | void;
  editingMonster?: Dnd5eMonster | null;
}

const TYPE_OPTIONS: { key: string; label: string }[] = [
  { key: "dragon", label: "Dragón" },
  { key: "monstrosity", label: "Monstruosidad" },
  { key: "undead", label: "No-muerto" },
  { key: "fiend", label: "Infernal" },
  { key: "aberration", label: "Aberración" },
  { key: "celestial", label: "Celestial" },
  { key: "elemental", label: "Elemental" },
  { key: "giant", label: "Gigante" },
  { key: "fey", label: "Hada" },
  { key: "construct", label: "Autómata" },
  { key: "beast", label: "Bestia" },
  { key: "humanoid", label: "Humanoide" },
  { key: "plant", label: "Planta" },
  { key: "ooze", label: "Limo" },
];

const SIZE_OPTIONS: { en: string; es: string }[] = [
  { en: "Tiny", es: "Diminuto" },
  { en: "Small", es: "Pequeño" },
  { en: "Medium", es: "Mediano" },
  { en: "Large", es: "Grande" },
  { en: "Huge", es: "Enorme" },
  { en: "Gargantuan", es: "Colosal" },
];

const CR_XP_MAP: Record<number, number> = {
  0: 10, 0.125: 25, 0.25: 50, 0.5: 100,
  1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800,
  6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900,
  11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000,
  16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000,
  21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000,
  26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000,
};

function slugifyMonster(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function splitCsv(text: string): string[] {
  return text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatMod(val: number): string {
  const m = Math.floor((val - 10) / 2);
  return m >= 0 ? `+${m}` : `${m}`;
}

export function BestiaryCreatorModal({
  isOpen,
  onClose,
  onSaveMonster,
  editingMonster,
}: BestiaryCreatorModalProps) {
  const [mode, setMode] = useState<"ai" | "manual">("manual");

  // AI Generator state
  const [aiDesc, setAiDesc] = useState("");
  const [aiType, setAiType] = useState("");
  const [aiCr, setAiCr] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRefs, setAiRefs] = useState<string[]>([]);
  const [aiWikiRefs, setAiWikiRefs] = useState<string[]>([]);

  // Form state
  const [nameEs, setNameEs] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [typeKey, setTypeKey] = useState("monstrosity");
  const [sizeEs, setSizeEs] = useState("Grande");
  const [alignmentEs, setAlignmentEs] = useState("Caótico neutral");
  const [cr, setCr] = useState<number>(5);
  const [ac, setAc] = useState<number>(15);
  const [acDesc, setAcDesc] = useState("armadura natural");
  const [hp, setHp] = useState<number>(95);
  const [hpRoll, setHpRoll] = useState("10d10 + 40");
  const [speedEs, setSpeedEs] = useState("Caminar 30 pies");
  const [str, setStr] = useState(16);
  const [dex, setDex] = useState(14);
  const [con, setCon] = useState(16);
  const [intStat, setIntStat] = useState(10);
  const [wis, setWis] = useState(12);
  const [cha, setCha] = useState(12);
  const [savesCsv, setSavesCsv] = useState("");
  const [skillsCsv, setSkillsCsv] = useState("Percepción +4");
  const [vulnCsv, setVulnCsv] = useState("");
  const [resCsv, setResCsv] = useState("");
  const [immCsv, setImmCsv] = useState("");
  const [condImmCsv, setCondImmCsv] = useState("");
  const [sensesEs, setSensesEs] = useState("Visión en la oscuridad 60 pies, Percepción pasiva 14");
  const [languagesEs, setLanguagesEs] = useState("Común");
  const [envCsv, setEnvCsv] = useState("Bosque, Montaña");
  const [lore, setLore] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [specialAbilities, setSpecialAbilities] = useState<BestiaryEntryItem[]>([]);
  const [actions, setActions] = useState<BestiaryEntryItem[]>([
    { name: "Multiataque", desc: "La criatura realiza dos ataques cuerpo a cuerpo." },
  ]);
  const [bonusActions, setBonusActions] = useState<BestiaryEntryItem[]>([]);
  const [reactions, setReactions] = useState<BestiaryEntryItem[]>([]);
  const [legendaryActions, setLegendaryActions] = useState<BestiaryEntryItem[]>([]);

  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [generatingImg, setGeneratingImg] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [imgModelNote, setImgModelNote] = useState<string | null>(null);
  const [showArtGallery, setShowArtGallery] = useState(false);
  const [showDownloadsPicker, setShowDownloadsPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingMonster) {
      setMode("manual");
      setNameEs(editingMonster.name_es || "");
      setNameEn(editingMonster.name || "");
      setTypeKey(editingMonster.type || "monstrosity");
      setSizeEs(editingMonster.size_es || "Mediano");
      setAlignmentEs(editingMonster.alignment_es || "Neutral");
      setCr(editingMonster.cr ?? 1);
      setAc(editingMonster.ac ?? 12);
      setAcDesc(editingMonster.ac_desc || "");
      setHp(editingMonster.hp ?? 30);
      setHpRoll(editingMonster.hp_roll || "");
      setSpeedEs(editingMonster.speed_es || "Caminar 30 pies");
      setStr(editingMonster.str ?? 10);
      setDex(editingMonster.dex ?? 10);
      setCon(editingMonster.con ?? 10);
      setIntStat(editingMonster.int ?? 10);
      setWis(editingMonster.wis ?? 10);
      setCha(editingMonster.cha ?? 10);
      setSavesCsv((editingMonster.saves_es || []).join(", "));
      setSkillsCsv((editingMonster.skills_es || []).join(", "));
      setVulnCsv((editingMonster.vulnerabilities_es || []).join(", "));
      setResCsv((editingMonster.resistances_es || []).join(", "));
      setImmCsv((editingMonster.immunities_es || []).join(", "));
      setCondImmCsv((editingMonster.condition_immunities_es || []).join(", "));
      setSensesEs(editingMonster.senses_es || "");
      setLanguagesEs(editingMonster.languages_es || "Ninguno");
      setEnvCsv((editingMonster.environment_es || []).join(", "));
      setLore(editingMonster.lore || editingMonster.desc || "");
      setImageUrl(editingMonster.image_url || "");
      setSpecialAbilities(editingMonster.special_abilities || []);
      setActions(editingMonster.actions || []);
      setBonusActions(editingMonster.bonus_actions || []);
      setReactions(editingMonster.reactions || []);
      setLegendaryActions(editingMonster.legendary_actions || []);
      setAiRefs([]);
      setAiWikiRefs([]);
    } else {
      setMode("ai");
      setAiDesc("");
      setAiType("");
      setAiCr("");
      setAiError(null);
      setAiRefs([]);
      setAiWikiRefs([]);
      setNameEs("");
      setNameEn("");
      setTypeKey("monstrosity");
      setSizeEs("Grande");
      setAlignmentEs("Caótico neutral");
      setCr(5);
      setAc(15);
      setAcDesc("armadura natural");
      setHp(95);
      setHpRoll("10d10 + 40");
      setSpeedEs("Caminar 30 pies");
      setStr(16);
      setDex(14);
      setCon(16);
      setIntStat(10);
      setWis(12);
      setCha(12);
      setSavesCsv("");
      setSkillsCsv("Percepción +4");
      setVulnCsv("");
      setResCsv("");
      setImmCsv("");
      setCondImmCsv("");
      setSensesEs("Visión en la oscuridad 60 pies, Percepción pasiva 14");
      setLanguagesEs("Común");
      setEnvCsv("");
      setLore("");
      setImageUrl("");
      setSpecialAbilities([]);
      setActions([{ name: "Multiataque", desc: "La criatura realiza dos ataques cuerpo a cuerpo." }]);
      setBonusActions([]);
      setReactions([]);
      setLegendaryActions([]);
    }
  }, [isOpen, editingMonster]);

  if (!isOpen) return null;

  const handleUploadImageFile = async (file: File) => {
    setUploadingImg(true);
    setImgError(null);
    setImgModelNote(null);
    try {
      const dataUrl = await readFileAsDataURL(file);
      const res = await uploadImageToServerAndGitHub(dataUrl, file.name, "covers");
      if (res?.success && res.url) {
        setImageUrl(res.url);
      } else {
        setImageUrl(dataUrl);
      }
    } catch {
      setImgError("No se pudo procesar el archivo de imagen.");
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleGenerateImageAI = async () => {
    if (generatingImg) return;
    playUiClick();
    setGeneratingImg(true);
    setImgError(null);
    setImgModelNote(null);
    try {
      const typeObj = TYPE_OPTIONS.find((t) => t.key === typeKey);
      const res = await fetch("/api/bestiary/ai-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_es: nameEs.trim() || "Criatura de fantasía oscura",
          name: nameEn.trim() || nameEs.trim(),
          type: typeKey,
          type_es: typeObj?.label || typeKey,
          size_es: sizeEs,
          lore: lore.trim() || aiDesc.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.imageUrl) {
        throw new Error(data?.error || `Error HTTP ${res.status}`);
      }
      setImageUrl(data.imageUrl);
      if (data.model) setImgModelNote(`Generada con ${data.model}`);
    } catch (err: any) {
      setImgError(err?.message || "No se pudo generar la ilustración con IA.");
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleGenerateWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiDesc.trim().length < 5 || aiLoading) return;
    playUiClick();
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/bestiary/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: aiDesc.trim(),
          type: aiType || undefined,
          cr: aiCr !== "" ? Number(aiCr) : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
      }
      const m = data.monster || {};
      setNameEs(m.name_es || m.name || "Criatura sin nombre");
      setNameEn(m.name || m.name_es || "");
      setTypeKey(TYPE_OPTIONS.some((t) => t.key === m.type) ? m.type : "monstrosity");
      setSizeEs(SIZE_OPTIONS.some((s) => s.es === m.size_es) ? m.size_es : "Grande");
      setAlignmentEs(m.alignment_es || "Neutral");
      setCr(Number(m.cr) || 5);
      setAc(Number(m.ac) || 15);
      setAcDesc(m.ac_desc || "armadura natural");
      setHp(Number(m.hp) || 90);
      setHpRoll(m.hp_roll || "");
      setSpeedEs(m.speed_es || "Caminar 30 pies");
      setStr(Number(m.str) || 14);
      setDex(Number(m.dex) || 12);
      setCon(Number(m.con) || 14);
      setIntStat(Number(m.int) || 10);
      setWis(Number(m.wis) || 12);
      setCha(Number(m.cha) || 10);
      setSavesCsv(Array.isArray(m.saves_es) ? m.saves_es.join(", ") : "");
      setSkillsCsv(Array.isArray(m.skills_es) ? m.skills_es.join(", ") : "");
      setVulnCsv(Array.isArray(m.vulnerabilities_es) ? m.vulnerabilities_es.join(", ") : "");
      setResCsv(Array.isArray(m.resistances_es) ? m.resistances_es.join(", ") : "");
      setImmCsv(Array.isArray(m.immunities_es) ? m.immunities_es.join(", ") : "");
      setCondImmCsv(Array.isArray(m.condition_immunities_es) ? m.condition_immunities_es.join(", ") : "");
      setSensesEs(m.senses_es || "");
      setLanguagesEs(m.languages_es || "Ninguno");
      setEnvCsv(Array.isArray(m.environment_es) ? m.environment_es.join(", ") : "");
      setLore(m.lore || "");
      setSpecialAbilities(Array.isArray(m.special_abilities) ? m.special_abilities : []);
      setActions(Array.isArray(m.actions) ? m.actions : []);
      setBonusActions(Array.isArray(m.bonus_actions) ? m.bonus_actions : []);
      setReactions(Array.isArray(m.reactions) ? m.reactions : []);
      setLegendaryActions(Array.isArray(m.legendary_actions) ? m.legendary_actions : []);
      setAiRefs(Array.isArray(data.referenceMonsters) ? data.referenceMonsters : []);
      setAiWikiRefs(Array.isArray(data.referenceArticles) ? data.referenceArticles : []);
      setMode("manual");
    } catch (err: any) {
      setAiError(err?.message || "No se pudo generar la criatura con Tarot AI.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEs.trim()) return;
    playUiClick();
    setSaving(true);
    try {
      const sizeObj = SIZE_OPTIONS.find((s) => s.es === sizeEs) || SIZE_OPTIONS[2];
      const typeObj = TYPE_OPTIONS.find((t) => t.key === typeKey) || TYPE_OPTIONS[1];
      const index =
        editingMonster?.index ||
        `${slugifyMonster(nameEs.trim())}-${Date.now().toString(36).slice(-4)}`;

      const monster: Dnd5eMonster = {
        index,
        name: nameEn.trim() || nameEs.trim(),
        name_es: nameEs.trim(),
        source: "CDD",
        source_name: "Caldo de Dragón · Homebrew",
        edition: "5.5e",
        size: sizeObj.en,
        size_es: sizeObj.es,
        type: typeObj.key,
        type_es: typeObj.label,
        subtype: "",
        alignment_es: alignmentEs.trim() || "Neutral",
        ac: Number(ac) || 10,
        ac_desc: acDesc.trim(),
        hp: Number(hp) || 10,
        hp_roll: hpRoll.trim(),
        speed_es: speedEs.trim() || "Caminar 30 pies",
        str: Number(str) || 10,
        dex: Number(dex) || 10,
        con: Number(con) || 10,
        int: Number(intStat) || 10,
        wis: Number(wis) || 10,
        cha: Number(cha) || 10,
        saves_es: splitCsv(savesCsv),
        skills_es: splitCsv(skillsCsv),
        vulnerabilities_es: splitCsv(vulnCsv),
        resistances_es: splitCsv(resCsv),
        immunities_es: splitCsv(immCsv),
        condition_immunities_es: splitCsv(condImmCsv),
        senses_es: sensesEs.trim(),
        languages_es: languagesEs.trim() || "Ninguno",
        environment_es: splitCsv(envCsv),
        cr: Number(cr) || 0,
        xp: CR_XP_MAP[Number(cr)] ?? Math.round((Number(cr) || 0) * 1000),
        desc: "",
        lore: lore.trim(),
        special_abilities: specialAbilities.filter((x) => x.name.trim() || x.desc.trim()),
        actions: actions.filter((x) => x.name.trim() || x.desc.trim()),
        bonus_actions: bonusActions.filter((x) => x.name.trim() || x.desc.trim()),
        reactions: reactions.filter((x) => x.name.trim() || x.desc.trim()),
        legendary_actions: legendaryActions.filter((x) => x.name.trim() || x.desc.trim()),
        image_url: imageUrl.trim(),
      };
      await onSaveMonster(monster);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const renderDynamicList = (
    title: string,
    items: BestiaryEntryItem[],
    setter: React.Dispatch<React.SetStateAction<BestiaryEntryItem[]>>
  ) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-heading text-xs uppercase tracking-[0.16em] text-primary">
          {title} ({items.length})
        </span>
        <button
          type="button"
          onClick={() => setter((prev) => [...prev, { name: "", desc: "" }])}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 border border-primary/30 text-[11px] font-heading uppercase tracking-wider text-primary hover:bg-primary/25 transition-colors"
        >
          <Plus className="h-3 w-3" /> Añadir
        </button>
      </div>
      {items.map((item, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-white/10 bg-[#070d18] p-3 space-y-2"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={item.name}
              onChange={(e) =>
                setter((prev) =>
                  prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                )
              }
              placeholder="Nombre (ej. Mordisco, Aliento de hielo…)"
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#05080f] border border-white/10 text-xs text-slate-100 focus:border-primary/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setter((prev) => prev.filter((_, i) => i !== idx))}
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
              title="Eliminar"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <textarea
            rows={2}
            value={item.desc}
            onChange={(e) =>
              setter((prev) =>
                prev.map((x, i) => (i === idx ? { ...x, desc: e.target.value } : x))
              )
            }
            placeholder="Descripción mecánica en castellano…"
            className="w-full px-3 py-1.5 rounded-lg bg-[#05080f] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none resize-y"
          />
        </div>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-primary/25 bg-[#09101d] text-slate-100 shadow-2xl shadow-black/70 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#060b14]">
          <div>
            <p className="text-[10px] font-heading uppercase tracking-[0.22em] text-primary">
              Modo Edición · Bestiario
            </p>
            <h2 className="font-heading text-lg sm:text-xl uppercase tracking-[0.1em] text-slate-100">
              {editingMonster ? `Editar: ${editingMonster.name_es}` : "Añadir Criatura al Bestiario"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        {!editingMonster && (
          <div className="flex items-center gap-2 px-5 py-3 border-b border-white/10 bg-[#070d18]">
            <button
              type="button"
              onClick={() => {
                playUiTab();
                setMode("ai");
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-heading uppercase tracking-[0.14em] transition-all ${
                mode === "ai"
                  ? "bg-primary/20 text-primary border border-primary/45"
                  : "text-slate-400 hover:text-slate-100 border border-transparent hover:bg-white/5"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Crear con Tarot AI
            </button>
            <button
              type="button"
              onClick={() => {
                playUiTab();
                setMode("manual");
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-heading uppercase tracking-[0.14em] transition-all ${
                mode === "manual"
                  ? "bg-primary/20 text-primary border border-primary/45"
                  : "text-slate-400 hover:text-slate-100 border border-transparent hover:bg-white/5"
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              A mano / Revisar ficha
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {mode === "ai" ? (
            <form onSubmit={handleGenerateWithAI} className="space-y-5 max-w-2xl mx-auto py-4">
              <div className="rounded-xl border border-primary/20 bg-primary/[0.05] p-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
                Describe la criatura que necesitas. <strong className="text-primary">Tarot AI</strong> buscará y leerá los monstruos oficiales de D&amp;D 5e/5.5e más similares por tipo, hábitat y VD para calibrar con precisión su CA, PG, bonificadores, CDs, rasgos, acciones y lore en castellano. Después podrás ajustar cualquier campo y asignar su imagen antes de guardarla.
              </div>

              <div className="space-y-2">
                <label className="block font-heading text-xs uppercase tracking-[0.16em] text-slate-300">
                  Descripción de la criatura
                </label>
                <textarea
                  rows={5}
                  value={aiDesc}
                  onChange={(e) => setAiDesc(e.target.value)}
                  placeholder="Ej: Un dragón abisal corrompido por la energía del Shadowfell que habita fosas marinas cerca de Kaliria, escupe niebla gélida que drena vitalidad, lanza conjuros de ilusión y es un jefe legendario para aventureros de nivel 12…"
                  className="w-full px-4 py-3 rounded-xl bg-[#05080f] border border-primary/25 focus:border-primary/60 focus:outline-none text-sm text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-heading text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                    Familia (opcional)
                  </label>
                  <select
                    value={aiType}
                    onChange={(e) => setAiType(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  >
                    <option value="">Que elija Tarot AI</option>
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-heading text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                    VD objetivo (opcional, 0 – 30)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="30"
                    value={aiCr}
                    onChange={(e) => setAiCr(e.target.value)}
                    placeholder="Ej. 12"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
              </div>

              {aiError && (
                <p className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-xl px-3.5 py-2.5">
                  {aiError}
                </p>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={aiLoading || aiDesc.trim().length < 5}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary/20 hover:bg-primary/30 border border-primary/50 text-xs font-heading uppercase tracking-[0.16em] text-primary transition-colors disabled:opacity-45 disabled:pointer-events-none"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Calibrando con monstruos similares…
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      Generar Statblock con Tarot AI
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form id="bestiary-manual-form" onSubmit={handleSave} className="space-y-6">
              {(aiRefs.length > 0 || aiWikiRefs.length > 0) && (
                <div className="rounded-xl border border-primary/25 bg-primary/10 px-4 py-2.5 text-xs text-slate-200 space-y-1">
                  {aiRefs.length > 0 && (
                    <div>
                      <span className="font-heading uppercase tracking-wider text-primary mr-2">
                        Calibrado con (D&amp;D):
                      </span>
                      {aiRefs.join(" · ")}
                    </div>
                  )}
                  {aiWikiRefs.length > 0 && (
                    <div>
                      <span className="font-heading uppercase tracking-wider text-primary mr-2">
                        Lore de la Dracopedia consultado:
                      </span>
                      {aiWikiRefs.join(" · ")}
                    </div>
                  )}
                </div>
              )}

              {/* Image Assignment Block (identical flow to Lore Articles) */}
              <div className="rounded-xl border border-white/10 bg-[#060b14] p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 aspect-[4/3] rounded-xl border border-primary/20 bg-[#05080f] overflow-hidden flex items-center justify-center">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={nameEs || "Vista previa"}
                      className="w-full h-full object-contain p-2"
                    />
                  ) : (
                    <div className="text-center text-slate-500 p-3">
                      <ImageIcon className="h-8 w-8 mx-auto mb-1 opacity-40" />
                      <span className="text-[11px]">Sin ilustración asignada</span>
                    </div>
                  )}
                </div>
                <div className="md:col-span-8 space-y-3">
                  <div className="font-heading text-xs uppercase tracking-[0.16em] text-primary">
                    Ilustración de la Criatura (como en los artículos)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadImageFile(f);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingImg}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/15 border border-primary/35 hover:bg-primary/25 text-xs text-primary transition-colors"
                    >
                      {uploadingImg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Subir desde el PC
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDownloadsPicker(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 hover:border-primary/40 text-xs text-slate-200 transition-colors"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-primary" />
                      Descargas
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowArtGallery(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 hover:border-primary/40 text-xs text-slate-200 transition-colors"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-primary" />
                      Galería de Arte
                    </button>
                    <button
                      type="button"
                      disabled={generatingImg}
                      onClick={handleGenerateImageAI}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/20 border border-primary/45 hover:bg-primary/30 text-xs font-medium text-primary transition-colors disabled:opacity-50"
                    >
                      {generatingImg ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generando con FLUX.1…
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          Generar con IA (Gratis)
                        </>
                      )}
                    </button>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl("");
                          setImgModelNote(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-red-500/30 text-xs text-red-400 hover:bg-red-500/10"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                  {imgModelNote && (
                    <p className="text-[11px] text-primary/90">{imgModelNote}</p>
                  )}
                  {imgError && (
                    <p className="text-[11px] text-red-400">{imgError}</p>
                  )}
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="O pega una URL directa de imagen (/images/... o https://...)"
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none"
                  />
                </div>
              </div>

              {/* Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Nombre (Castellano) *
                  </label>
                  <input
                    required
                    type="text"
                    value={nameEs}
                    onChange={(e) => setNameEs(e.target.value)}
                    placeholder="Ej. Dragón Abisal del Shadowfell"
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Familia
                  </label>
                  <select
                    value={typeKey}
                    onChange={(e) => setTypeKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Tamaño
                  </label>
                  <select
                    value={sizeEs}
                    onChange={(e) => setSizeEs(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  >
                    {SIZE_OPTIONS.map((s) => (
                      <option key={s.es} value={s.es}>
                        {s.es}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Alineamiento
                  </label>
                  <input
                    type="text"
                    value={alignmentEs}
                    onChange={(e) => setAlignmentEs(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    VD (CR)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="30"
                    value={cr}
                    onChange={(e) => setCr(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    CA
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    value={ac}
                    onChange={(e) => setAc(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Tipo de CA
                  </label>
                  <input
                    type="text"
                    value={acDesc}
                    onChange={(e) => setAcDesc(e.target.value)}
                    placeholder="armadura natural"
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    PG
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={hp}
                    onChange={(e) => setHp(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Dados de Golpe
                  </label>
                  <input
                    type="text"
                    value={hpRoll}
                    onChange={(e) => setHpRoll(e.target.value)}
                    placeholder="12d10 + 48"
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                    Velocidad
                  </label>
                  <input
                    type="text"
                    value={speedEs}
                    onChange={(e) => setSpeedEs(e.target.value)}
                    placeholder="Caminar 30 pies, Vuelo 60 pies"
                    className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-sm text-slate-100 focus:border-primary/50 focus:outline-none"
                  />
                </div>
              </div>

              {/* 6 Ability Scores */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-heading text-xs uppercase tracking-[0.16em] text-primary">
                  <Shield className="h-3.5 w-3.5" /> Atributos
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {[
                    { label: "FUE", val: str, set: setStr },
                    { label: "DES", val: dex, set: setDex },
                    { label: "CON", val: con, set: setCon },
                    { label: "INT", val: intStat, set: setIntStat },
                    { label: "SAB", val: wis, set: setWis },
                    { label: "CAR", val: cha, set: setCha },
                  ].map((st) => (
                    <div
                      key={st.label}
                      className="rounded-xl border border-white/10 bg-[#060b14] p-2.5 text-center"
                    >
                      <label className="block text-[10px] font-heading uppercase text-primary/90">
                        {st.label} ({formatMod(st.val)})
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={st.val}
                        onChange={(e) => st.set(Number(e.target.value))}
                        className="mt-1 w-full text-center px-1 py-1 rounded bg-[#05080f] border border-white/10 text-sm font-heading text-slate-100 focus:border-primary/50 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Defenses, Senses, Languages, Habitats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: "Tiradas de salvación (separadas por coma)", val: savesCsv, set: setSavesCsv, ph: "CON +7, SAB +5" },
                  { label: "Habilidades (separadas por coma)", val: skillsCsv, set: setSkillsCsv, ph: "Percepción +8, Sigilo +5" },
                  { label: "Resistencias al daño", val: resCsv, set: setResCsv, ph: "frío, necrótico" },
                  { label: "Inmunidades al daño", val: immCsv, set: setImmCsv, ph: "veneno" },
                  { label: "Vulnerabilidades al daño", val: vulnCsv, set: setVulnCsv, ph: "radiante" },
                  { label: "Inmunidades a estados", val: condImmCsv, set: setCondImmCsv, ph: "Asustado, Envenenado" },
                  { label: "Sentidos", val: sensesEs, set: setSensesEs, ph: "Visión en la oscuridad 120 pies, Percepción pasiva 18" },
                  { label: "Idiomas", val: languagesEs, set: setLanguagesEs, ph: "Común, Dracónico" },
                  { label: "Hábitats (separados por coma)", val: envCsv, set: setEnvCsv, ph: "Costa, Submarino, Infraoscuridad" },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-[10px] font-heading uppercase tracking-wider text-slate-400 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="text"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      placeholder={f.ph}
                      className="w-full px-3 py-2 rounded-lg bg-[#05080f] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {/* Lore */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 font-heading text-xs uppercase tracking-[0.16em] text-primary">
                  <BookOpen className="h-3.5 w-3.5" /> Trasfondo y Lore
                </label>
                <textarea
                  rows={4}
                  value={lore}
                  onChange={(e) => setLore(e.target.value)}
                  placeholder="Historia, hábitat, ecología y leyendas de esta criatura…"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-slate-200 focus:border-primary/50 focus:outline-none resize-y"
                />
              </div>

              {/* Dynamic Statblock Sections */}
              <div className="space-y-5">
                {renderDynamicList("Rasgos Especiales", specialAbilities, setSpecialAbilities)}
                {renderDynamicList("Acciones", actions, setActions)}
                {renderDynamicList("Acciones Adicionales", bonusActions, setBonusActions)}
                {renderDynamicList("Reacciones", reactions, setReactions)}
                {renderDynamicList("Acciones Legendarias", legendaryActions, setLegendaryActions)}
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        {mode === "manual" && (
          <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-white/10 bg-[#060b14]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/10 text-xs font-heading uppercase tracking-wider text-slate-400 hover:text-slate-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="bestiary-manual-form"
              disabled={saving || !nameEs.trim()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary/20 hover:bg-primary/30 border border-primary/50 text-xs font-heading uppercase tracking-[0.16em] text-primary transition-colors disabled:opacity-45"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar en el Bestiario
            </button>
          </div>
        )}
      </div>

      {/* Reused Lore Image Pickers */}
      <ArtGalleryPickerModal
        isOpen={showArtGallery}
        onClose={() => setShowArtGallery(false)}
        initialQuery={nameEs || nameEn || "Dragon"}
        targetType="cover"
        articleTitle={nameEs || "Criatura"}
        englishName={nameEn || ""}
        currentImageUrl={imageUrl}
        onSelectImage={(selectedUrl: string) => {
          if (typeof selectedUrl === "string" && selectedUrl.trim()) {
            setImageUrl(selectedUrl.trim());
            setImgError(null);
            setImgModelNote(null);
          }
          setShowArtGallery(false);
        }}
      />

      {showDownloadsPicker && (
        <DownloadsImagePickerModal
          isOpen={showDownloadsPicker}
          onClose={() => setShowDownloadsPicker(false)}
          articleTitle={nameEs || "Criatura"}
          onSelectImageFile={(file) => {
            setShowDownloadsPicker(false);
            handleUploadImageFile(file);
          }}
          onOpenManualFileInput={() => {
            setShowDownloadsPicker(false);
            fileInputRef.current?.click();
          }}
        />
      )}
    </div>
  );
}
