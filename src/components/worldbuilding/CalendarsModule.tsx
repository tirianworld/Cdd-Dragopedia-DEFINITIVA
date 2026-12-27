import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Moon,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CalendarHoliday,
  CalendarMonth,
  CalendarMoon,
  WorldCalendar,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";

interface CalendarsModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

function getMoonPhase(dayOfYear: number, moon: CalendarMoon): { label: string; fraction: number } {
  const cycle = Math.max(1, moon.cycleDays);
  const phase = (((dayOfYear + moon.offsetDays) % cycle) + cycle) % cycle;
  const ratio = phase / cycle;
  if (ratio < 0.08 || ratio > 0.92) return { label: "Luna Nueva", fraction: 0.05 };
  if (ratio < 0.25) return { label: "Creciente", fraction: 0.3 };
  if (ratio < 0.42) return { label: "Cuarto Creciente", fraction: 0.55 };
  if (ratio < 0.58) return { label: "Luna Llena", fraction: 1 };
  if (ratio < 0.75) return { label: "Gibosa Menguante", fraction: 0.7 };
  return { label: "Cuarto Menguante", fraction: 0.35 };
}

export function CalendarsModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: CalendarsModuleProps) {
  const [activeCalId, setActiveCalId] = useState<string>(workspace.calendars[0]?.id || "");
  const [configTab, setConfigTab] = useState<"holidays" | "months" | "moons">("holidays");

  // New holiday draft
  const [holName, setHolName] = useState("");
  const [holDay, setHolDay] = useState(1);
  const [holDesc, setHolDesc] = useState("");

  // New month draft
  const [monthName, setMonthName] = useState("");
  const [monthDays, setMonthDays] = useState(30);
  const [monthSeason, setMonthSeason] = useState("Primavera");

  // New moon draft
  const [moonName, setMoonName] = useState("");
  const [moonCycle, setMoonCycle] = useState(30);
  const [moonColor, setMoonColor] = useState("#6ee7e0");

  const activeCal = useMemo(
    () => workspace.calendars.find((c) => c.id === activeCalId) || workspace.calendars[0] || null,
    [workspace.calendars, activeCalId]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const updateCalendar = (updater: (cal: WorldCalendar) => WorldCalendar) => {
    if (!activeCal) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      calendars: prev.calendars.map((c) => (c.id === activeCal.id ? updater(c) : c)),
    }));
  };

  const createCalendar = () => {
    const next: WorldCalendar = {
      id: generateId("cal"),
      name: `Calendario ${workspace.calendars.length + 1}`,
      eraSuffix: "E.N.",
      currentYear: 1,
      currentMonthIndex: 0,
      currentDay: 1,
      weekdays: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
      months: [
        { id: generateId("m"), name: "Primer Mes", days: 30, season: "Invierno" },
        { id: generateId("m"), name: "Segundo Mes", days: 30, season: "Primavera" },
        { id: generateId("m"), name: "Tercer Mes", days: 30, season: "Verano" },
        { id: generateId("m"), name: "Cuarto Mes", days: 30, season: "Otoño" },
      ],
      moons: [
        { id: generateId("moon"), name: "Luna Mayor", cycleDays: 28, offsetDays: 0, color: "#cbd5e1" },
      ],
      holidays: [],
    };
    onUpdateWorkspace((prev) => ({ ...prev, calendars: [...prev.calendars, next] }));
    setActiveCalId(next.id);
  };

  const currentMonth: CalendarMonth | null = activeCal
    ? activeCal.months[activeCal.currentMonthIndex] || activeCal.months[0] || null
    : null;

  const daysBeforeCurrentMonth = useMemo(() => {
    if (!activeCal) return 0;
    return activeCal.months
      .slice(0, activeCal.currentMonthIndex)
      .reduce((acc, m) => acc + m.days, 0);
  }, [activeCal]);

  const totalDaysInYear = useMemo(() => {
    if (!activeCal) return 360;
    return activeCal.months.reduce((acc, m) => acc + m.days, 0);
  }, [activeCal]);

  const absoluteDay = useMemo(() => {
    if (!activeCal) return 1;
    return activeCal.currentYear * totalDaysInYear + daysBeforeCurrentMonth + activeCal.currentDay;
  }, [activeCal, totalDaysInYear, daysBeforeCurrentMonth]);

  const monthHolidays = useMemo(() => {
    if (!activeCal) return [];
    return activeCal.holidays.filter((h) => h.monthIndex === activeCal.currentMonthIndex);
  }, [activeCal]);

  const firstWeekdayOffset = activeCal
    ? ((activeCal.currentYear * totalDaysInYear + daysBeforeCurrentMonth) %
        Math.max(1, activeCal.weekdays.length) +
        activeCal.weekdays.length) %
      Math.max(1, activeCal.weekdays.length)
    : 0;

  const stepMonth = (delta: number) => {
    if (!activeCal || activeCal.months.length === 0) return;
    let nextMonth = activeCal.currentMonthIndex + delta;
    let nextYear = activeCal.currentYear;
    if (nextMonth < 0) {
      nextMonth = activeCal.months.length - 1;
      nextYear -= 1;
    } else if (nextMonth >= activeCal.months.length) {
      nextMonth = 0;
      nextYear += 1;
    }
    updateCalendar((c) => ({
      ...c,
      currentMonthIndex: nextMonth,
      currentYear: nextYear,
      currentDay: Math.min(c.currentDay, c.months[nextMonth]?.days || 1),
    }));
  };

  const addHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCal || !holName.trim()) return;
    const item: CalendarHoliday = {
      id: generateId("hol"),
      monthIndex: activeCal.currentMonthIndex,
      day: Math.max(1, Math.min(currentMonth?.days || 30, holDay)),
      name: holName.trim(),
      description: holDesc.trim() || "Festividad oficial del calendario.",
    };
    updateCalendar((c) => ({ ...c, holidays: [...c.holidays, item] }));
    setHolName("");
    setHolDesc("");
  };

  const addMonth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!monthName.trim()) return;
    const m: CalendarMonth = {
      id: generateId("m"),
      name: monthName.trim(),
      days: Math.max(1, Math.min(90, monthDays)),
      season: monthSeason,
    };
    updateCalendar((c) => ({ ...c, months: [...c.months, m] }));
    setMonthName("");
  };

  const addMoon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moonName.trim()) return;
    const m: CalendarMoon = {
      id: generateId("moon"),
      name: moonName.trim(),
      cycleDays: Math.max(3, moonCycle),
      offsetDays: 0,
      color: moonColor,
    };
    updateCalendar((c) => ({ ...c, moons: [...c.moons, m] }));
    setMoonName("");
  };

  if (!activeCal) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <button
          type="button"
          onClick={createCalendar}
          className="px-4 py-2 bg-[#d4a853] text-[#07090f] rounded-lg text-xs font-semibold cursor-pointer"
        >
          Crear Primer Calendario
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Top Toolbar */}
      <div className="px-5 py-3 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
            {workspace.calendars.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCalId(c.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  activeCal.id === c.id ? "bg-[#192334] text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={createCalendar}
            className="h-8 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo Calendario</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="font-mono tabular-nums text-slate-200">
            {activeCal.currentDay} de {currentMonth?.name} · {activeCal.currentYear} {activeCal.eraSuffix}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{totalDaysInYear} días/año</span>
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col xl:flex-row min-h-0 overflow-hidden">
        {/* Left/Center Monthly Calendar Grid + Celestial Moons */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Month Navigation Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">
                {currentMonth?.season} · Mes {activeCal.currentMonthIndex + 1} de {activeCal.months.length}
              </p>
              <h2 className="font-heading text-2xl font-bold text-slate-50">
                {currentMonth?.name}, {activeCal.currentYear} {activeCal.eraSuffix}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Mes anterior"
                className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#0e131d] hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="number"
                value={activeCal.currentYear}
                onChange={(e) => updateCalendar((c) => ({ ...c, currentYear: Number(e.target.value) }))}
                aria-label="Año actual"
                className="h-9 w-24 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs font-mono tabular-nums text-center text-white"
              />
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Mes siguiente"
                className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#0e131d] hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Celestial Moon Phases for Selected Date */}
          {activeCal.moons.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeCal.moons.map((moon) => {
                const phase = getMoonPhase(absoluteDay, moon);
                return (
                  <div
                    key={moon.id}
                    className="p-3.5 rounded-xl bg-[#0e131d] border border-white/10 flex items-center gap-3.5"
                  >
                    <div
                      className="w-9 h-9 rounded-full border border-white/20 shrink-0 relative overflow-hidden bg-[#07090f]"
                      title={phase.label}
                    >
                      <div
                        className="absolute inset-y-0 right-0 rounded-full"
                        style={{
                          width: `${Math.round(phase.fraction * 100)}%`,
                          backgroundColor: moon.color,
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">{moon.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {phase.label} · <span className="font-mono tabular-nums">Ciclo {moon.cycleDays}d</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Monthly Calendar Grid */}
          {currentMonth && (
            <div className="border border-white/10 rounded-xl overflow-hidden bg-[#0e131d]">
              <div
                className="grid border-b border-white/10 bg-[#0b0f17]"
                style={{ gridTemplateColumns: `repeat(${activeCal.weekdays.length}, minmax(0, 1fr))` }}
              >
                {activeCal.weekdays.map((wd) => (
                  <div
                    key={wd}
                    className="px-2 py-2.5 text-center text-[11px] font-mono text-slate-400 truncate"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div
                className="grid divide-x divide-y divide-white/5"
                style={{ gridTemplateColumns: `repeat(${activeCal.weekdays.length}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
                  <div key={`pad-${i}`} className="min-h-[82px] bg-[#090c12]/60" />
                ))}

                {Array.from({ length: currentMonth.days }).map((_, i) => {
                  const dayNum = i + 1;
                  const isSelected = activeCal.currentDay === dayNum;
                  const dayHolidays = monthHolidays.filter((h) => h.day === dayNum);
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => updateCalendar((c) => ({ ...c, currentDay: dayNum }))}
                      className={`min-h-[82px] p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#1a2538] ring-1 ring-inset ring-[#d4a853]"
                          : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-mono tabular-nums ${
                            isSelected ? "text-[#d4a853] font-bold" : "text-slate-300"
                          }`}
                        >
                          {dayNum}
                        </span>
                        {dayHolidays.length > 0 && (
                          <Sparkles className="w-3 h-3 text-[#d4a853] shrink-0" />
                        )}
                      </div>

                      <div className="space-y-1 mt-1">
                        {dayHolidays.map((h) => (
                          <p
                            key={h.id}
                            className="text-[10px] leading-tight text-[#6ee7e0] truncate font-medium"
                          >
                            {h.name}
                          </p>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Calendar Structure & Holidays Builder */}
        <aside className="w-full xl:w-96 border-t xl:border-t-0 xl:border-l border-white/10 bg-[#0b0f17] overflow-y-auto p-5 space-y-5 shrink-0">
          {/* Calendar Identity */}
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Nombre del calendario</label>
              <input
                type="text"
                value={activeCal.name}
                onChange={(e) => updateCalendar((c) => ({ ...c, name: e.target.value }))}
                className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Sufijo Era</label>
              <input
                type="text"
                value={activeCal.eraSuffix}
                onChange={(e) => updateCalendar((c) => ({ ...c, eraSuffix: e.target.value }))}
                className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs font-mono text-white"
              />
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
            {(
              [
                { id: "holidays", label: "Festividades" },
                { id: "months", label: "Meses" },
                { id: "moons", label: "Lunas" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setConfigTab(t.id)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  configTab === t.id ? "bg-[#1a2436] text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {configTab === "holidays" && (
            <div className="space-y-4">
              <form onSubmit={addHoliday} className="space-y-2.5 p-3.5 rounded-xl bg-[#090c12] border border-white/10">
                <p className="text-xs font-semibold text-slate-200">
                  Añadir festividad en {currentMonth?.name}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={currentMonth?.days || 30}
                    value={holDay}
                    onChange={(e) => setHolDay(Number(e.target.value))}
                    placeholder="Día"
                    className="h-8 px-2 bg-[#0e131d] border border-white/10 rounded-lg text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    value={holName}
                    onChange={(e) => setHolName(e.target.value)}
                    placeholder="Nombre del evento..."
                    className="col-span-3 h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>
                <input
                  type="text"
                  value={holDesc}
                  onChange={(e) => setHolDesc(e.target.value)}
                  placeholder="Descripción breve..."
                  className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-200"
                />
                <button
                  type="submit"
                  className="w-full h-8 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Guardar Festividad
                </button>
              </form>

              <div className="space-y-2">
                {activeCal.holidays.map((h) => {
                  const mName = activeCal.months[h.monthIndex]?.name || `Mes ${h.monthIndex + 1}`;
                  const linked = h.linkedCardId ? cardMap.get(h.linkedCardId) : null;
                  return (
                    <div
                      key={h.id}
                      className="p-3 rounded-lg bg-[#0e131d] border border-white/10 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-mono tabular-nums text-[#d4a853]">
                            Día {h.day} · {mName}
                          </p>
                          <p className="text-xs font-semibold text-slate-100">{h.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateCalendar((c) => ({
                              ...c,
                              holidays: c.holidays.filter((x) => x.id !== h.id),
                            }))
                          }
                          aria-label="Eliminar festividad"
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400">{h.description}</p>
                      {linked && (
                        <button
                          type="button"
                          onClick={() => onOpenCard(linked.id)}
                          className="text-[11px] text-[#6ee7e0] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{linked.title}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {configTab === "months" && (
            <div className="space-y-4">
              <form onSubmit={addMonth} className="space-y-2.5 p-3.5 rounded-xl bg-[#090c12] border border-white/10">
                <p className="text-xs font-semibold text-slate-200">Nuevo mes</p>
                <input
                  type="text"
                  value={monthName}
                  onChange={(e) => setMonthName(e.target.value)}
                  placeholder="Nombre del mes..."
                  className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={monthDays}
                    onChange={(e) => setMonthDays(Number(e.target.value))}
                    className="h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs font-mono text-white"
                  />
                  <select
                    value={monthSeason}
                    onChange={(e) => setMonthSeason(e.target.value)}
                    className="h-8 px-2 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                  >
                    <option>Invierno</option>
                    <option>Primavera</option>
                    <option>Verano</option>
                    <option>Otoño</option>
                    <option>Eclipse</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full h-8 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Añadir Mes
                </button>
              </form>

              <div className="space-y-1.5">
                {activeCal.months.map((m, idx) => (
                  <div
                    key={m.id}
                    className="px-3 py-2 rounded-lg bg-[#0e131d] border border-white/10 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-100">{idx + 1}. {m.name}</span>
                      <span className="text-slate-500 ml-2">{m.season}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-slate-400">{m.days}d</span>
                      {activeCal.months.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateCalendar((c) => ({
                              ...c,
                              months: c.months.filter((x) => x.id !== m.id),
                              currentMonthIndex: 0,
                            }))
                          }
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {configTab === "moons" && (
            <div className="space-y-4">
              <form onSubmit={addMoon} className="space-y-2.5 p-3.5 rounded-xl bg-[#090c12] border border-white/10">
                <p className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-[#6ee7e0]" />
                  <span>Añadir cuerpo celeste</span>
                </p>
                <input
                  type="text"
                  value={moonName}
                  onChange={(e) => setMoonName(e.target.value)}
                  placeholder="Nombre de la luna..."
                  className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={3}
                    value={moonCycle}
                    onChange={(e) => setMoonCycle(Number(e.target.value))}
                    placeholder="Días de ciclo"
                    className="h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs font-mono text-white"
                  />
                  <input
                    type="color"
                    value={moonColor}
                    onChange={(e) => setMoonColor(e.target.value)}
                    className="w-full h-8 p-1 bg-[#0e131d] border border-white/10 rounded-lg cursor-pointer"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-8 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Añadir Luna
                </button>
              </form>

              <div className="space-y-2">
                {activeCal.moons.map((m) => (
                  <div
                    key={m.id}
                    className="px-3 py-2.5 rounded-lg bg-[#0e131d] border border-white/10 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: m.color }} />
                      <span className="font-medium text-slate-100">{m.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-slate-400">{m.cycleDays}d</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCalendar((c) => ({
                            ...c,
                            moons: c.moons.filter((x) => x.id !== m.id),
                          }))
                        }
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
