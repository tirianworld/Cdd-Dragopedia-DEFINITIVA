import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Swords,
  Shield,
  Coins,
  Backpack,
  BookOpen,
  Sparkles,
  Heart,
  Skull,
  Plus,
  Minus,
  RotateCcw,
  Check,
  Crown,
  Flame,
  Trash2,
  Upload,
  ExternalLink,
  UserPlus,
  AlertTriangle,
} from "lucide-react";
import {
  ARMOR_MATRIX,
  CALDO_CAMPAIGNS,
  CALDO_CLASSES,
  CaldoCharacterProfile,
  DEFAULT_CHARACTERS,
  QUICK_COMBAT_SPELLS,
  SHOP_COSMETICS,
  calculateClassHp,
  calculateClassSpellSlots,
} from "../data/caldoAppData";

interface EnemyTracker {
  id: string;
  name: string;
  maxHp: number;
  currentHp: number;
  ac: number;
}

interface CaldoAppPersistedState {
  campaignId: "consejo_omega" | "doce_marcas" | "fin_del_mundo";
  activeCharId: string;
  characters: CaldoCharacterProfile[];
  enemies: EnemyTracker[];
  caldoCoins: number;
  redeemedCodes: string[];
  ownedCosmetics: string[];
  equippedLogoId: string;
  equippedFondoId: string;
  noNegativeNumbers: boolean;
  gmMode: boolean;
}

const STORAGE_KEY = "caldo_dragon_app_v8_web_state";

function loadInitialState(): CaldoAppPersistedState {
  const defaults: CaldoAppPersistedState = {
    campaignId: "doce_marcas",
    activeCharId: "raxxar",
    characters: DEFAULT_CHARACTERS,
    enemies: [
      { id: "enemy-1", name: "Guardia de Drangleic", maxHp: 65, currentHp: 65, ac: 16 },
    ],
    caldoCoins: 2,
    redeemedCodes: [],
    ownedCosmetics: SHOP_COSMETICS.filter((c) => c.defaultOwned).map((c) => c.id),
    equippedLogoId: "logo_default",
    equippedFondoId: "fondo_default",
    noNegativeNumbers: true,
    gmMode: false,
  };

  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      characters: Array.isArray(parsed?.characters) && parsed.characters.length > 0
        ? parsed.characters
        : defaults.characters,
      enemies: Array.isArray(parsed?.enemies) ? parsed.enemies : defaults.enemies,
      ownedCosmetics: Array.isArray(parsed?.ownedCosmetics)
        ? Array.from(new Set([...defaults.ownedCosmetics, ...parsed.ownedCosmetics]))
        : defaults.ownedCosmetics,
      redeemedCodes: Array.isArray(parsed?.redeemedCodes) ? parsed.redeemedCodes : [],
    };
  } catch {
    return defaults;
  }
}

type AppTab = "combate" | "nivel" | "economia" | "inventario" | "grimorio";

export function CaldoDragonApp() {
  const [state, setState] = useState<CaldoAppPersistedState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<AppTab>("combate");

  // Transient form states
  const [hpDeltaInput, setHpDeltaInput] = useState("10");
  const [goldDeltaInput, setGoldDeltaInput] = useState("25");
  const [coinCodeInput, setCoinCodeInput] = useState("");
  const [coinMessage, setCoinMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Enemy creation & quick damage
  const [newEnemyName, setNewEnemyName] = useState("");
  const [newEnemyHp, setNewEnemyHp] = useState("50");
  const [newEnemyAc, setNewEnemyAc] = useState("14");
  const [enemyDamageInputs, setEnemyDamageInputs] = useState<Record<string, string>>({});

  // Custom character modal/inline
  const [showNewCharForm, setShowNewCharForm] = useState(false);
  const [newCharName, setNewCharName] = useState("");
  const [newCharPlayer, setNewCharPlayer] = useState("");
  const [newCharClass, setNewCharClass] = useState("guerrero");

  // Armor calculator
  const [armorType, setArmorType] = useState("Media");
  const [armorMaterial, setArmorMaterial] = useState("Acero");

  // Inventory form
  const [newItemName, setNewItemName] = useState("");
  const [newItemQty, setNewItemQty] = useState("1");
  const [newItemNotes, setNewItemNotes] = useState("");
  const [newItemImg, setNewItemImg] = useState<string>("");

  // Persist cleanly on every state update (fixes all Unity PlayerPrefs save bugs!)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const activeChar = useMemo(
    () => state.characters.find((c) => c.id === state.activeCharId) || state.characters[0],
    [state.characters, state.activeCharId]
  );

  const activeCampaign = useMemo(
    () => CALDO_CAMPAIGNS.find((c) => c.id === state.campaignId) || CALDO_CAMPAIGNS[1],
    [state.campaignId]
  );

  const equippedLogo = useMemo(
    () => SHOP_COSMETICS.find((c) => c.id === state.equippedLogoId) || SHOP_COSMETICS[0],
    [state.equippedLogoId]
  );

  const equippedFondo = useMemo(
    () => SHOP_COSMETICS.find((c) => c.id === state.equippedFondoId) || SHOP_COSMETICS.find((c) => c.id === "fondo_default")!,
    [state.equippedFondoId]
  );

  const updateChar = (charId: string, updater: (c: CaldoCharacterProfile) => CaldoCharacterProfile) => {
    setState((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === charId ? updater(c) : c)),
    }));
  };

  // --- Combat HP Actions (per-character isolated, fixing WarModeStats.cs bug!) ---
  const applyHpChange = (charId: string, delta: number) => {
    updateChar(charId, (c) => {
      const next = c.currentHp + delta;
      const clamped = state.noNegativeNumbers ? Math.max(0, next) : next;
      return {
        ...c,
        currentHp: clamped,
        isKo: clamped <= 0 ? true : delta > 0 ? false : c.isKo,
      };
    });
  };

  const setExactHp = (charId: string, value: number) => {
    const clean = state.noNegativeNumbers ? Math.max(0, value) : value;
    updateChar(charId, (c) => ({
      ...c,
      currentHp: clean,
      isKo: clean <= 0,
    }));
  };

  const applyGoldChange = (charId: string, delta: number) => {
    updateChar(charId, (c) => {
      const next = c.gold + delta;
      return {
        ...c,
        gold: state.noNegativeNumbers ? Math.max(0, next) : next,
      };
    });
  };

  // --- Level & Class Calculator ---
  const { totalHp: calcMaxHp, dangerZone: calcDangerZone } = useMemo(
    () => calculateClassHp(activeChar.classId, activeChar.level, activeChar.extraHp),
    [activeChar.classId, activeChar.level, activeChar.extraHp]
  );

  const classSlots = useMemo(
    () => calculateClassSpellSlots(activeChar.classId, activeChar.level, 0),
    [activeChar.classId, activeChar.level]
  );

  const syncCalculatedHpToCharacter = () => {
    updateChar(activeChar.id, (c) => ({
      ...c,
      maxHp: calcMaxHp,
      currentHp: calcMaxHp,
      isKo: false,
    }));
  };

  // --- Enemy Tracker (fixes enemyscalculatelive.cs AC & negative HP bugs!) ---
  const addEnemy = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newEnemyName.trim() || `Enemigo #${state.enemies.length + 1}`;
    const hp = Math.max(1, parseInt(newEnemyHp, 10) || 40);
    const ac = Math.max(1, parseInt(newEnemyAc, 10) || 12);
    setState((prev) => ({
      ...prev,
      enemies: [...prev.enemies, { id: `enemy-${Date.now()}`, name, maxHp: hp, currentHp: hp, ac }],
    }));
    setNewEnemyName("");
  };

  const damageEnemy = (enemyId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      enemies: prev.enemies.map((en) =>
        en.id === enemyId
          ? { ...en, currentHp: Math.max(0, Math.min(en.maxHp * 2, en.currentHp + delta)) }
          : en
      ),
    }));
  };

  const removeEnemy = (enemyId: string) => {
    setState((prev) => ({
      ...prev,
      enemies: prev.enemies.filter((en) => en.id !== enemyId),
    }));
  };

  // --- CaldoCoins Code Redemption (fixes CaldoCoins.cs save bug!) ---
  const handleRedeemCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = coinCodeInput.trim();
    if (!code) return;
    const expected = activeChar.coinCode;
    if (!expected || code !== expected) {
      setCoinMessage({ type: "err", text: `Código inválido para ${activeChar.heroName}.` });
      return;
    }
    const redeemKey = `${activeChar.id}:${code}`;
    if (state.redeemedCodes.includes(redeemKey)) {
      setCoinMessage({ type: "err", text: "Este código ya fue canjeado." });
      return;
    }
    setState((prev) => ({
      ...prev,
      caldoCoins: prev.caldoCoins + 1,
      redeemedCodes: [...prev.redeemedCodes, redeemKey],
    }));
    setCoinCodeInput("");
    setCoinMessage({ type: "ok", text: "+1 CaldoCoin añadida y guardada." });
  };

  // --- Cosmetic Shop (fixes ShopManager.cs DefaultFondoBuy bug!) ---
  const handleBuyOrEquipCosmetic = (itemId: string) => {
    const item = SHOP_COSMETICS.find((c) => c.id === itemId);
    if (!item) return;
    const isOwned = state.ownedCosmetics.includes(item.id);
    if (!isOwned) {
      if (state.caldoCoins < item.cost) return;
      setState((prev) => ({
        ...prev,
        caldoCoins: prev.caldoCoins - item.cost,
        ownedCosmetics: [...prev.ownedCosmetics, item.id],
        equippedLogoId: item.category === "logo" ? item.id : prev.equippedLogoId,
        equippedFondoId: item.category === "fondo" ? item.id : prev.equippedFondoId,
      }));
    } else {
      setState((prev) => ({
        ...prev,
        equippedLogoId: item.category === "logo" ? item.id : prev.equippedLogoId,
        equippedFondoId: item.category === "fondo" ? item.id : prev.equippedFondoId,
      }));
    }
  };

  // --- Create Custom Character ---
  const handleCreateCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    const heroName = newCharName.trim();
    if (!heroName) return;
    const { totalHp } = calculateClassHp(newCharClass, 1, 0);
    const id = `custom-${Date.now()}`;
    const created: CaldoCharacterProfile = {
      id,
      heroName,
      playerName: newCharPlayer.trim() || "Jugador",
      classId: newCharClass,
      level: 1,
      maxHp: totalHp,
      currentHp: totalHp,
      extraHp: 0,
      gold: 50,
      isKo: false,
      accent: "#2dd4bf",
      spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      inventory: [],
    };
    setState((prev) => ({
      ...prev,
      activeCharId: id,
      characters: [...prev.characters, created],
    }));
    setNewCharName("");
    setNewCharPlayer("");
    setShowNewCharForm(false);
  };

  // --- Inventory Upload (HTML5 FileReader replacing AndroidJavaClass!) ---
  const handleItemImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setNewItemImg(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    if (!name) return;
    const qty = Math.max(1, parseInt(newItemQty, 10) || 1);
    updateChar(activeChar.id, (c) => ({
      ...c,
      inventory: [
        ...c.inventory,
        {
          id: `item-${Date.now()}`,
          name,
          qty,
          notes: newItemNotes.trim() || undefined,
          imageDataUrl: newItemImg || undefined,
        },
      ],
    }));
    setNewItemName("");
    setNewItemQty("1");
    setNewItemNotes("");
    setNewItemImg("");
  };

  const armorTypes = useMemo(() => Array.from(new Set(ARMOR_MATRIX.map((a) => a.type))), []);
  const materialsForType = useMemo(
    () => ARMOR_MATRIX.filter((a) => a.type === armorType).map((a) => a.material),
    [armorType]
  );
  const selectedArmor = useMemo(
    () =>
      ARMOR_MATRIX.find((a) => a.type === armorType && a.material === armorMaterial) ||
      ARMOR_MATRIX.find((a) => a.type === armorType) ||
      ARMOR_MATRIX[0],
    [armorType, armorMaterial]
  );

  const activeDangerThreshold = Math.round(activeChar.maxHp * 0.2);
  const isActiveInDanger = activeChar.currentHp > 0 && activeChar.currentHp <= activeDangerThreshold;

  const tabs: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: "combate", label: "Combate", icon: <Swords className="h-3.5 w-3.5" /> },
    { id: "nivel", label: "Nivel y Magia", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: "economia", label: "Oro y Tienda", icon: <Coins className="h-3.5 w-3.5" /> },
    { id: "inventario", label: "Inventario", icon: <Backpack className="h-3.5 w-3.5" /> },
    { id: "grimorio", label: "Grimorio", icon: <BookOpen className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-[calc(100vh-3.5rem)] w-full bg-[#05080f] text-foreground font-body relative overflow-x-hidden">
      {/* Dynamic Cosmetic Theme Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-500"
        style={{ background: equippedFondo.bgGradient }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* 1. Masthead & Active Campaign / Player Selector */}
        <header className="rounded-2xl bg-card/85 backdrop-blur-xl border border-border/80 p-5 sm:p-6 shadow-2xl relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
            style={{ background: `linear-gradient(90deg, transparent, ${equippedLogo.accent}, transparent)` }}
          />
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em]">
                <span style={{ color: equippedLogo.accent }} className="font-bold">
                  {equippedLogo.name}
                </span>
                <span className="text-muted-foreground/40">·</span>
                <span style={{ color: activeCampaign.accent }}>{activeCampaign.name}</span>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-[0.06em] text-foreground">
                Caldo de Dragón App
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
                Compañero de mesa para jugadores y GM: combate en vivo, vida y zona de peligro,
                calculadora de clases y conjuros, oro, CaldoCoins, tienda e inventario.
              </p>
            </div>

            {/* Right Quick Metrics & Campaign Switcher */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-secondary/55 border border-border/70">
                <div>
                  <span className="block text-[9px] font-mono uppercase tracking-wider text-muted-foreground">Oro</span>
                  <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                    {activeChar.gold.toLocaleString("es-ES")}
                  </span>
                </div>
                <span className="h-6 w-px bg-border/70" />
                <div>
                  <span className="block text-[9px] font-mono uppercase tracking-wider text-muted-foreground">CaldoCoins</span>
                  <span className="font-mono text-sm font-bold text-primary tabular-nums">
                    {state.caldoCoins}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, gmMode: !prev.gmMode }))}
                className={`h-10 px-3.5 rounded-xl border text-[10px] font-heading font-bold uppercase tracking-[0.15em] flex items-center gap-1.5 transition-all cursor-pointer ${
                  state.gmMode
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                    : "bg-secondary/50 border-border/80 text-muted-foreground hover:text-foreground"
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                <span>{state.gmMode ? "Modo GM Activo" : "Modo GM"}</span>
              </button>
            </div>
          </div>

          {/* Campaign & Player Picker Row */}
          <div className="mt-5 pt-4 border-t border-border/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Campaigns */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CALDO_CAMPAIGNS.map((camp) => {
                const selected = state.campaignId === camp.id;
                return (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => setState((p) => ({ ...p, campaignId: camp.id }))}
                    className={`px-3 py-1.5 rounded-lg text-[10.5px] font-heading font-semibold uppercase tracking-[0.1em] border transition-all cursor-pointer ${
                      selected
                        ? "bg-secondary border-primary/50 text-foreground"
                        : "bg-transparent border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary/40"
                    }`}
                  >
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle"
                      style={{ backgroundColor: camp.accent }}
                    />
                    {camp.name}
                  </button>
                );
              })}
            </div>

            {/* Active Character Selector + Add Custom */}
            <div className="flex items-center gap-2">
              <select
                aria-label="Seleccionar personaje activo"
                value={activeChar.id}
                onChange={(e) => setState((p) => ({ ...p, activeCharId: e.target.value }))}
                className="h-9 px-3 rounded-lg bg-secondary/70 border border-border text-xs font-medium text-foreground focus:outline-none focus:border-primary/60 cursor-pointer"
              >
                {state.characters.map((ch) => (
                  <option key={ch.id} value={ch.id} className="bg-[#0b101c] text-foreground">
                    {ch.heroName} ({ch.playerName}) · Nv.{ch.level}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewCharForm((v) => !v)}
                className="h-9 px-3 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/40 text-[10px] font-heading font-bold uppercase tracking-[0.12em] text-primary flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Nuevo</span>
              </button>
            </div>
          </div>

          {/* Inline Custom Character Creator */}
          <AnimatePresence>
            {showNewCharForm && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleCreateCharacter}
                className="overflow-hidden mt-3 pt-3 border-t border-border/50 flex flex-wrap items-end gap-2.5"
              >
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Nombre del héroe
                  </label>
                  <input
                    type="text"
                    required
                    value={newCharName}
                    onChange={(e) => setNewCharName(e.target.value)}
                    placeholder="Ej: Limeyr"
                    className="h-8 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Jugador
                  </label>
                  <input
                    type="text"
                    value={newCharPlayer}
                    onChange={(e) => setNewCharPlayer(e.target.value)}
                    placeholder="Nombre"
                    className="h-8 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Clase
                  </label>
                  <select
                    value={newCharClass}
                    onChange={(e) => setNewCharClass(e.target.value)}
                    className="h-8 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs text-foreground"
                  >
                    {CALDO_CLASSES.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#0b101c]">
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  Crear
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </header>

        {/* 2. Navigation Tabs */}
        <nav className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-card/80 border border-border/70 backdrop-blur-xl">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex-1 min-w-[115px] h-9 px-3 rounded-lg text-[11px] font-heading font-bold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="caldo-app-active-tab"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-primary shadow-md shadow-primary/25 pointer-events-none"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {tab.icon}
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* 3. Tab Views */}
        <AnimatePresence mode="wait">
          {/* TAB 1: COMBATE (WAR MODE + PARTY + KAIRON + ENEMIES) */}
          {activeTab === "combate" && (
            <motion.section
              key="combate"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* Active Hero Combat Card */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                        Modo Guerra · Personaje Activo
                      </span>
                      <h2 className="font-heading text-xl font-bold text-foreground mt-0.5 flex items-center gap-2">
                        <span>{activeChar.heroName}</span>
                        {activeChar.isKo && (
                          <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-400/40 text-red-300 font-mono text-[10px] uppercase">
                            K.O.
                          </span>
                        )}
                        {isActiveInDanger && !activeChar.isKo && (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono text-[10px] uppercase animate-pulse">
                            Zona de Peligro
                          </span>
                        )}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateChar(activeChar.id, (c) => ({ ...c, isKo: !c.isKo }))}
                      className={`px-3 py-1.5 rounded-lg border text-[10px] font-heading font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                        activeChar.isKo
                          ? "bg-red-500/25 border-red-400/60 text-red-200"
                          : "bg-secondary/60 border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Skull className="h-3.5 w-3.5" />
                      {activeChar.isKo ? "Revivir" : "Marcar K.O."}
                    </button>
                  </div>

                  {/* HP Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Heart className="h-3.5 w-3.5 text-rose-400" />
                        Puntos de Vida
                      </span>
                      <span className="font-mono text-2xl font-bold text-foreground tabular-nums">
                        {activeChar.currentHp}{" "}
                        <span className="text-sm font-normal text-muted-foreground">
                          / {activeChar.maxHp}
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-secondary overflow-hidden border border-border/60">
                      <div
                        className={`h-full transition-all duration-300 ${
                          activeChar.isKo
                            ? "bg-red-700"
                            : isActiveInDanger
                            ? "bg-amber-500"
                            : "bg-gradient-to-r from-emerald-500 to-teal-400"
                        }`}
                        style={{
                          width: `${Math.max(0, Math.min(100, (activeChar.currentHp / Math.max(1, activeChar.maxHp)) * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                      <span>Zona de peligro: ≤ {activeDangerThreshold} HP</span>
                      <span>Vida extra: +{activeChar.extraHp}</span>
                    </div>
                  </div>

                  {/* Quick HP Controls */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={0}
                      value={hpDeltaInput}
                      onChange={(e) => setHpDeltaInput(e.target.value)}
                      className="w-20 h-9 px-2.5 rounded-lg bg-secondary/70 border border-border font-mono text-sm text-foreground text-center"
                    />
                    <button
                      type="button"
                      onClick={() => applyHpChange(activeChar.id, -(parseInt(hpDeltaInput, 10) || 0))}
                      className="h-9 px-3.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" /> Daño
                    </button>
                    <button
                      type="button"
                      onClick={() => applyHpChange(activeChar.id, parseInt(hpDeltaInput, 10) || 0)}
                      className="h-9 px-3.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Curar
                    </button>
                    <button
                      type="button"
                      onClick={() => setExactHp(activeChar.id, parseInt(hpDeltaInput, 10) || 0)}
                      className="h-9 px-3 rounded-lg bg-secondary/60 hover:bg-secondary border border-border text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Fijar
                    </button>
                    <button
                      type="button"
                      onClick={() => setExactHp(activeChar.id, activeChar.maxHp)}
                      className="h-9 px-3 rounded-lg bg-secondary/60 hover:bg-secondary border border-border text-xs text-muted-foreground hover:text-foreground ml-auto flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" /> Max
                    </button>
                  </div>

                  {/* Kairon Special Gauge (0..10) */}
                  {activeChar.id === "kairon" && (
                    <div className="pt-3 border-t border-border/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-heading font-semibold uppercase tracking-wider text-purple-300">
                          <Flame className="h-3.5 w-3.5" /> Medidor Especial de Kairon
                        </span>
                        <span className="font-mono text-sm font-bold text-purple-200">
                          {activeChar.kaironGauge ?? 0} / 10
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateChar("kairon", (c) => ({
                              ...c,
                              kaironGauge: Math.max(0, (c.kaironGauge ?? 0) - 1),
                            }))
                          }
                          className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex-1 h-2.5 rounded-full bg-secondary overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-400 transition-all duration-300"
                            style={{ width: `${((activeChar.kaironGauge ?? 0) / 10) * 100}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateChar("kairon", (c) => ({
                              ...c,
                              kaironGauge: Math.min(10, (c.kaironGauge ?? 0) + 1),
                            }))
                          }
                          className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Party Overview Grid */}
                <div className="rounded-2xl bg-card/85 border border-border/80 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      Estado del Grupo ({state.characters.length})
                    </h3>
                    <label className="flex items-center gap-1.5 text-[10px] text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.noNegativeNumbers}
                        onChange={(e) => setState((p) => ({ ...p, noNegativeNumbers: e.target.checked }))}
                        className="accent-primary"
                      />
                      Evitar negativos
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {state.characters.map((ch) => {
                      const pct = Math.max(0, Math.min(100, (ch.currentHp / Math.max(1, ch.maxHp)) * 100));
                      const isSelected = ch.id === activeChar.id;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setState((p) => ({ ...p, activeCharId: ch.id }))}
                          className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-primary/10 border-primary/50"
                              : "bg-secondary/35 border-border/60 hover:border-border"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground truncate">
                              {ch.heroName}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-foreground/90">
                              {ch.isKo ? "K.O." : `${ch.currentHp}/${ch.maxHp}`}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-secondary overflow-hidden">
                            <div
                              className="h-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: ch.isKo ? "#ef4444" : pct <= 20 ? "#f59e0b" : ch.accent,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Multi-Enemy HP & AC Tracker */}
              <div className="lg:col-span-5 rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4 h-fit">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-rose-300">
                    Combate · Enemigos
                  </span>
                  <h2 className="font-heading text-lg font-bold text-foreground mt-0.5">
                    Rastreador de Enemigos
                  </h2>
                </div>

                <form onSubmit={addEnemy} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newEnemyName}
                    onChange={(e) => setNewEnemyName(e.target.value)}
                    placeholder="Nombre enemigo..."
                    className="col-span-6 h-8 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs text-foreground"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newEnemyHp}
                    onChange={(e) => setNewEnemyHp(e.target.value)}
                    placeholder="HP"
                    title="Puntos de vida"
                    className="col-span-2 h-8 px-2 rounded-lg bg-secondary/70 border border-border text-xs text-center font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newEnemyAc}
                    onChange={(e) => setNewEnemyAc(e.target.value)}
                    placeholder="CA"
                    title="Clase de Armadura"
                    className="col-span-2 h-8 px-2 rounded-lg bg-secondary/70 border border-border text-xs text-center font-mono"
                  />
                  <button
                    type="submit"
                    className="col-span-2 h-8 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 flex items-center justify-center cursor-pointer"
                    title="Añadir enemigo"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>

                <div className="space-y-3">
                  {state.enemies.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-6">
                      Sin enemigos activos. Añade uno arriba para seguir su HP y CA.
                    </p>
                  )}
                  {state.enemies.map((en) => {
                    const pct = Math.max(0, Math.min(100, (en.currentHp / Math.max(1, en.maxHp)) * 100));
                    const danger = en.currentHp > 0 && pct <= 20;
                    const dmgStr = enemyDamageInputs[en.id] ?? "8";
                    return (
                      <div
                        key={en.id}
                        className="p-3.5 rounded-xl bg-secondary/40 border border-border/70 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-foreground block truncate">
                              {en.name}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              CA {en.ac} · {en.currentHp}/{en.maxHp} HP
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {danger && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 flex items-center gap-1">
                                <AlertTriangle className="h-2.5 w-2.5" /> Crítico
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => removeEnemy(en.id)}
                              className="p-1 text-muted-foreground hover:text-rose-400 cursor-pointer"
                              title="Eliminar enemigo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              en.currentHp === 0 ? "bg-zinc-600" : danger ? "bg-amber-500" : "bg-rose-500"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            value={dmgStr}
                            onChange={(e) =>
                              setEnemyDamageInputs((p) => ({ ...p, [en.id]: e.target.value }))
                            }
                            className="w-16 h-7 px-2 rounded bg-secondary border border-border text-xs font-mono text-center"
                          />
                          <button
                            type="button"
                            onClick={() => damageEnemy(en.id, -(parseInt(dmgStr, 10) || 0))}
                            className="flex-1 h-7 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-[10px] font-semibold text-rose-200 cursor-pointer"
                          >
                            - Daño
                          </button>
                          <button
                            type="button"
                            onClick={() => damageEnemy(en.id, parseInt(dmgStr, 10) || 0)}
                            className="flex-1 h-7 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                          >
                            + Curar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.section>
          )}

          {/* TAB 2: NIVEL, HP, ESPACIOS DE CONJURO Y ARMADURAS */}
          {activeTab === "nivel" && (
            <motion.section
              key="nivel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* HP & Class Calculator */}
              <div className="lg:col-span-6 rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                    Fórmulas Oficiales Caldo de Dragón (16 Clases)
                  </span>
                  <h2 className="font-heading text-lg font-bold text-foreground mt-0.5">
                    Calculadora de Nivel y Vida
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                      Clase
                    </label>
                    <select
                      value={activeChar.classId}
                      onChange={(e) => updateChar(activeChar.id, (c) => ({ ...c, classId: e.target.value }))}
                      className="w-full h-9 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs text-foreground"
                    >
                      {CALDO_CLASSES.map((cls) => (
                        <option key={cls.id} value={cls.id} className="bg-[#0b101c]">
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                      Nivel (1–20)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={activeChar.level}
                      onChange={(e) =>
                        updateChar(activeChar.id, (c) => ({
                          ...c,
                          level: Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)),
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-secondary/70 border border-border font-mono text-sm text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                      Vida Extra
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={activeChar.extraHp}
                      onChange={(e) =>
                        updateChar(activeChar.id, (c) => ({
                          ...c,
                          extraHp: Math.max(0, parseInt(e.target.value, 10) || 0),
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-secondary/70 border border-border font-mono text-sm text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-secondary/50 border border-border/70">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      HP Total Calculado
                    </span>
                    <span className="font-heading text-3xl font-extrabold text-primary tabular-nums">
                      {calcMaxHp}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-secondary/50 border border-border/70">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Zona de Peligro (20%)
                    </span>
                    <span className="font-heading text-3xl font-extrabold text-amber-300 tabular-nums">
                      {calcDangerZone}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={syncCalculatedHpToCharacter}
                  className="w-full h-9 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-xs font-heading font-bold uppercase tracking-[0.14em] text-primary cursor-pointer transition-colors"
                >
                  Aplicar {calcMaxHp} HP a {activeChar.heroName}
                </button>

                {/* Armor Calculator */}
                <div className="pt-4 border-t border-border/60 space-y-3">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-primary" />
                    <h3 className="font-heading text-xs font-bold uppercase tracking-[0.15em] text-foreground">
                      Calculadora de Armaduras (Ligereza y Resistencia)
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={armorType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setArmorType(nextType);
                        const firstMat = ARMOR_MATRIX.find((a) => a.type === nextType)?.material;
                        if (firstMat) setArmorMaterial(firstMat);
                      }}
                      className="h-9 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs"
                    >
                      {armorTypes.map((t) => (
                        <option key={t} value={t} className="bg-[#0b101c]">
                          {t}
                        </option>
                      ))}
                    </select>
                    <select
                      value={armorMaterial}
                      onChange={(e) => setArmorMaterial(e.target.value)}
                      className="h-9 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs"
                    >
                      {materialsForType.map((m) => (
                        <option key={m} value={m} className="bg-[#0b101c]">
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="p-2.5 rounded-lg bg-secondary/40 border border-border/60">
                      <span className="text-[10px] text-muted-foreground block">Ligereza</span>
                      <span className="font-mono text-base font-bold text-sky-300">
                        {selectedArmor.lightnessBonus >= 0 ? `+${selectedArmor.lightnessBonus}` : selectedArmor.lightnessBonus}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-secondary/40 border border-border/60">
                      <span className="text-[10px] text-muted-foreground block">Resistencia</span>
                      <span className="font-mono text-base font-bold text-emerald-300">
                        +{selectedArmor.resistanceBonus}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Spell Slots Tracker (Nv 1 - Nv 9) */}
              <div className="lg:col-span-6 rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-purple-300">
                      Espacios de Conjuro · Nv.{activeChar.level}
                    </span>
                    <h2 className="font-heading text-lg font-bold text-foreground mt-0.5">
                      Control de Ranuras Mágicas
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateChar(activeChar.id, (c) => ({
                        ...c,
                        spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/40 text-[10px] font-heading font-bold uppercase tracking-wider text-purple-200 cursor-pointer"
                  >
                    Descanso Largo
                  </button>
                </div>

                {classSlots.every((v) => v === 0) ? (
                  <div className="p-8 rounded-xl border border-dashed border-border/70 text-center text-xs text-muted-foreground">
                    La clase seleccionada no dispone de espacios de conjuro a nivel {activeChar.level}.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {classSlots.map((maxSlots, idx) => {
                      if (maxSlots === 0) return null;
                      const spent = Math.min(maxSlots, activeChar.spentSlots?.[idx] || 0);
                      const remaining = maxSlots - spent;
                      return (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-secondary/45 border border-border/70 flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="text-xs font-heading font-bold text-foreground block">
                              Nivel {idx + 1}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {remaining} / {maxSlots} disponibles
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {Array.from({ length: maxSlots }).map((_, dotIdx) => {
                              const isUsed = dotIdx < spent;
                              return (
                                <button
                                  key={dotIdx}
                                  type="button"
                                  onClick={() =>
                                    updateChar(activeChar.id, (c) => {
                                      const nextSpent = [...(c.spentSlots || [0, 0, 0, 0, 0, 0, 0, 0, 0])];
                                      nextSpent[idx] = isUsed ? dotIdx : dotIdx + 1;
                                      return { ...c, spentSlots: nextSpent };
                                    })
                                  }
                                  className={`w-5 h-5 rounded-full border transition-all cursor-pointer ${
                                    isUsed
                                      ? "bg-secondary border-border/80 opacity-40"
                                      : "bg-purple-500/80 border-purple-300 shadow-[0_0_8px_rgba(168,85,247,0.5)]"
                                  }`}
                                  title={isUsed ? "Recuperar espacio" : "Gastar espacio"}
                                />
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.section>
          )}

          {/* TAB 3: ECONOMÍA (ORO, CALDOCOINS Y TIENDA) */}
          {activeTab === "economia" && (
            <motion.section
              key="economia"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Gold Wallet */}
                <div className="rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300">
                        Bolsa de {activeChar.heroName}
                      </span>
                      <h2 className="font-heading text-lg font-bold text-foreground">Oro</h2>
                    </div>
                    <span className="font-mono text-3xl font-extrabold text-amber-300 tabular-nums">
                      {activeChar.gold.toLocaleString("es-ES")} po
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={goldDeltaInput}
                      onChange={(e) => setGoldDeltaInput(e.target.value)}
                      className="w-24 h-9 px-2.5 rounded-lg bg-secondary/70 border border-border font-mono text-sm text-center"
                    />
                    <button
                      type="button"
                      onClick={() => applyGoldChange(activeChar.id, parseInt(goldDeltaInput, 10) || 0)}
                      className="flex-1 h-9 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 cursor-pointer"
                    >
                      + Añadir Oro
                    </button>
                    <button
                      type="button"
                      onClick={() => applyGoldChange(activeChar.id, -(parseInt(goldDeltaInput, 10) || 0))}
                      className="flex-1 h-9 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer"
                    >
                      - Gastar Oro
                    </button>
                  </div>
                </div>

                {/* CaldoCoins + Code Redemption */}
                <div className="rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                        Moneda Especial de la App
                      </span>
                      <h2 className="font-heading text-lg font-bold text-foreground">CaldoCoins</h2>
                    </div>
                    <span className="font-mono text-3xl font-extrabold text-primary tabular-nums">
                      {state.caldoCoins} CC
                    </span>
                  </div>
                  <form onSubmit={handleRedeemCode} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={coinCodeInput}
                      onChange={(e) => setCoinCodeInput(e.target.value)}
                      placeholder="Código secreto de jugador..."
                      className="flex-1 h-9 px-3 rounded-lg bg-secondary/70 border border-border text-xs font-mono"
                    />
                    <button
                      type="submit"
                      className="h-9 px-4 rounded-lg bg-primary/20 hover:bg-primary/30 border border-primary/45 text-xs font-heading font-bold uppercase tracking-wider text-primary cursor-pointer"
                    >
                      Canjear
                    </button>
                    {state.gmMode && (
                      <button
                        type="button"
                        onClick={() => setState((p) => ({ ...p, caldoCoins: p.caldoCoins + 1 }))}
                        className="h-9 px-3 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-mono text-amber-200 cursor-pointer"
                        title="Añadir 1 CaldoCoin (GM)"
                      >
                        +1 GM
                      </button>
                    )}
                  </form>
                  {coinMessage && (
                    <p
                      className={`text-xs ${
                        coinMessage.type === "ok" ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {coinMessage.text}
                    </p>
                  )}
                </div>
              </div>

              {/* Cosmetic Shop (Emblemas y Temas de Fondo) */}
              <div className="rounded-2xl bg-card/85 border border-border/80 p-5 space-y-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                    Personalización en Vivo
                  </span>
                  <h2 className="font-heading text-lg font-bold text-foreground">
                    Tienda de Emblemas y Fondos
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SHOP_COSMETICS.map((item) => {
                    const owned = state.ownedCosmetics.includes(item.id);
                    const equipped =
                      item.category === "logo"
                        ? state.equippedLogoId === item.id
                        : state.equippedFondoId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                          equipped
                            ? "bg-primary/10 border-primary/50"
                            : "bg-secondary/35 border-border/70"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: item.accent }}
                          />
                          <div className="min-w-0">
                            <span className="block text-[9.5px] font-mono uppercase text-muted-foreground">
                              {item.category === "logo" ? "Emblema" : "Fondo"}
                            </span>
                            <span className="block text-xs font-semibold text-foreground truncate">
                              {item.name}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!owned && state.caldoCoins < item.cost}
                          onClick={() => handleBuyOrEquipCosmetic(item.id)}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-heading font-bold uppercase tracking-wider shrink-0 cursor-pointer transition-all disabled:opacity-40 ${
                            equipped
                              ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-200"
                              : owned
                              ? "bg-secondary hover:bg-secondary/80 border border-border text-foreground"
                              : "bg-primary/20 hover:bg-primary/30 border border-primary/40 text-primary"
                          }`}
                        >
                          {equipped ? (
                            <span className="flex items-center gap-1">
                              <Check className="h-3 w-3" /> Activo
                            </span>
                          ) : owned ? (
                            "Equipar"
                          ) : (
                            `${item.cost} CC`
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.section>
          )}

          {/* TAB 4: INVENTARIO VISUAL */}
          {activeTab === "inventario" && (
            <motion.section
              key="inventario"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl bg-card/85 border border-border/80 p-5 space-y-5"
            >
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                  Mochila de {activeChar.heroName}
                </span>
                <h2 className="font-heading text-lg font-bold text-foreground">
                  Inventario Visual
                </h2>
              </div>

              <form onSubmit={handleAddInventoryItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Nombre del objeto..."
                  className="sm:col-span-4 h-9 px-3 rounded-lg bg-secondary/70 border border-border text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={newItemQty}
                  onChange={(e) => setNewItemQty(e.target.value)}
                  className="sm:col-span-2 h-9 px-2.5 rounded-lg bg-secondary/70 border border-border text-xs font-mono text-center"
                />
                <input
                  type="text"
                  value={newItemNotes}
                  onChange={(e) => setNewItemNotes(e.target.value)}
                  placeholder="Notas / efecto..."
                  className="sm:col-span-3 h-9 px-3 rounded-lg bg-secondary/70 border border-border text-xs"
                />
                <label className="sm:col-span-1 h-9 rounded-lg bg-secondary/60 hover:bg-secondary border border-border flex items-center justify-center cursor-pointer" title="Subir imagen">
                  <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                  <input type="file" accept="image/*" onChange={handleItemImageUpload} className="hidden" />
                </label>
                <button
                  type="submit"
                  className="sm:col-span-2 h-9 rounded-lg bg-primary text-primary-foreground text-xs font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  Añadir
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeChar.inventory.length === 0 && (
                  <p className="col-span-full text-xs text-muted-foreground text-center py-8">
                    El inventario de {activeChar.heroName} está vacío.
                  </p>
                )}
                {activeChar.inventory.map((it) => (
                  <div
                    key={it.id}
                    className="p-3 rounded-xl bg-secondary/40 border border-border/70 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {it.imageDataUrl ? (
                        <img src={it.imageDataUrl} alt={it.name} className="w-10 h-10 rounded-lg object-cover border border-border shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-secondary border border-border/70 flex items-center justify-center shrink-0 text-primary">
                          <Backpack className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="block text-xs font-semibold text-foreground truncate">
                          {it.name} <span className="font-mono text-primary">×{it.qty}</span>
                        </span>
                        {it.notes && (
                          <span className="block text-[10px] text-muted-foreground truncate">
                            {it.notes}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateChar(activeChar.id, (c) => ({
                          ...c,
                          inventory: c.inventory.filter((x) => x.id !== it.id),
                        }))
                      }
                      className="p-1.5 text-muted-foreground hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </motion.section>
          )}

          {/* TAB 5: GRIMORIO RÁPIDO */}
          {activeTab === "grimorio" && (
            <motion.section
              key="grimorio"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                    Registro Rápido de Combate
                  </span>
                  <h2 className="font-heading text-lg font-bold text-foreground">
                    Conjuros de Referencia
                  </h2>
                </div>
                <Link
                  to="/spellbook"
                  className="px-3.5 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-xs font-heading font-bold uppercase tracking-wider text-primary flex items-center gap-1.5"
                >
                  <span>Abrir Grimorio Completo</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {QUICK_COMBAT_SPELLS.map((sp) => (
                  <article
                    key={sp.id}
                    className="rounded-2xl bg-card/85 border border-border/80 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-primary">
                          {sp.level}
                        </span>
                        <h3 className="font-heading text-sm font-bold text-foreground">{sp.name}</h3>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-secondary text-[10px] font-mono text-amber-300">
                        {sp.damageType}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{sp.description}</p>
                    <div className="pt-2 border-t border-border/50 flex flex-wrap gap-3 text-[10px] font-mono text-muted-foreground">
                      <span>Lanzamiento: {sp.castingTime}</span>
                      <span>Alcance: {sp.range}</span>
                      <span>Duración: {sp.duration}</span>
                    </div>
                  </article>
                ))}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
export default CaldoDragonApp;
