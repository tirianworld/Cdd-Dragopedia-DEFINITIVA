import React from 'react';
import { motion } from 'motion/react';
import { Menu } from 'lucide-react';
import { Character, ViewTab } from '../types';

interface NavbarProps {
  currentTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  characters?: Character[];
  activeCharacter?: Character | null;
  onSelectCharacter?: (charId: string) => void;
  version?: '2014' | '2024';
  onChangeVersion?: (ver: '2014' | '2024') => void;
  language: 'es' | 'en';
  onChangeLanguage: (lang: 'es' | 'en') => void;
  onQuickLongRest?: () => void;
  totalSpellsCount: number;
  onOpenMobileSidebar: () => void;
  onOpenEmbedModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  language,
  onChangeLanguage,
  totalSpellsCount,
  onOpenMobileSidebar,
}) => {
  const navTabs: { id: ViewTab; labelEs: string; labelEn: string }[] = [
    { id: 'catalog', labelEs: 'Catálogo', labelEn: 'Catalog' },
    { id: 'spell-lists', labelEs: 'Listas', labelEn: 'Lists' },
    { id: 'public-gallery', labelEs: 'Galería Pública', labelEn: 'Public Gallery' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#070b12]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-lg shadow-black/30 relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/45 to-transparent" />
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
        {/* Left: Mobile Toggle & Grimoire Title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.1] text-slate-300 hover:text-white cursor-pointer"
            aria-label="Abrir menú"
          >
            <Menu className="w-4 h-4 text-primary" />
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('catalog')}
            className="flex items-center gap-3 cursor-pointer group text-left"
          >
            <span className="w-[3px] h-5 rounded-full bg-primary shrink-0" />
            <div className="flex items-center gap-2.5">
              <span className="font-heading text-xs sm:text-sm font-bold tracking-[0.2em] text-slate-100 group-hover:text-primary transition-colors uppercase">
                {language === 'es' ? 'Grimorio Arcano' : 'Arcane Grimoire'}
              </span>
              <span className="hidden md:inline text-[10px] font-mono uppercase tracking-[0.16em] text-muted-foreground border-l border-white/15 pl-2.5">
                {totalSpellsCount} {language === 'es' ? 'Conjuros' : 'Spells'}
              </span>
            </div>
          </button>
        </div>

        {/* Right: AAA layoutId Tabs & Language Switcher */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <nav className="flex items-center gap-1 bg-[#0b111c]/90 p-1 rounded-xl border border-white/[0.08]">
            {navTabs.map((tab) => {
              const isActive =
                currentTab === tab.id || (tab.id === 'catalog' && currentTab === 'spellbook');
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`relative px-3 py-1.5 rounded-lg text-[10px] font-heading font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    tab.id === 'public-gallery' ? 'hidden sm:inline-flex' : 'inline-flex'
                  } ${
                    isActive
                      ? 'text-primary'
                      : 'text-muted-foreground hover:text-slate-100'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="spellbook-nav-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-primary/15 border border-primary/35 pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">
                    {language === 'es' ? tab.labelEs : tab.labelEn}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Language Switcher */}
          <div className="flex items-center bg-[#0b111c]/90 p-1 rounded-xl border border-white/[0.08] text-[10px] font-mono">
            {(['es', 'en'] as const).map((langCode) => {
              const isSelected = language === langCode;
              return (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => onChangeLanguage(langCode)}
                  className={`relative px-2 py-1 rounded-lg font-bold uppercase tracking-widest transition-colors cursor-pointer ${
                    isSelected ? 'text-primary' : 'text-muted-foreground hover:text-slate-200'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="spellbook-lang-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-primary/15 border border-primary/30 pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">{langCode}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
};
