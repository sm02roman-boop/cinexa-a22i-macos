import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Cpu,
  Layers,
  MonitorCog,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Sun,
  Usb,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const {
    displays,
    selectedDisplay,
    profiles,
    setActiveNav,
    promoteMain,
    toggleMirroring,
    setBrightnessWarmth,
    writeVcp,
    applyProfile,
    refreshDisplays,
    runDdcProbe,
    resetColorTables,
  } = useDisplays();

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const external = displays.find((d) => !d.isBuiltin) ?? selectedDisplay;

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    // 1. Profiles
    for (const p of profiles) {
      list.push({
        id: `prof-${p.id}`,
        group: 'Profiles',
        title: `Apply Profile: ${p.name}`,
        subtitle: `${p.badge} · Bright ${p.brightnessPercent}% · Warmth ${p.warmthPercent}%`,
        icon: <Bookmark className="h-4 w-4 text-[#F5A524]" />,
        run: () => {
          if (external) void applyProfile(p.id, external.displayId);
        },
      });
    }

    // 2. Hardware Quick Actions
    if (external) {
      list.push(
        {
          id: 'act-main',
          group: 'Display Actions',
          title: `Promote ${external.name} to Main Display`,
          subtitle: 'Moves macOS Menu Bar & Dock to origin (0, 0)',
          icon: <Star className="h-4 w-4 text-[#34D399]" />,
          run: () => void promoteMain(external.displayId),
        },
        {
          id: 'act-extend',
          group: 'Display Actions',
          title: 'Switch to Extended Desktop (Un-Mirror)',
          subtitle: 'Separates external monitor from built-in screen',
          icon: <MonitorCog className="h-4 w-4 text-[#34D399]" />,
          run: () => void toggleMirroring(external.displayId, null),
        },
      );

      for (const b of [100, 75, 50, 25]) {
        list.push({
          id: `bright-${b}`,
          group: 'Quick Luminance',
          title: `Set Brightness to ${b}%`,
          subtitle: `Writes to ${external.name} (Hardware DDC + LUT)`,
          icon: <Sun className="h-4 w-4 text-[#F5A524]" />,
          run: () => void setBrightnessWarmth(external.displayId, b, external.warmthPercent),
        });
      }

      if (external.ddcSupported) {
        for (const v of [80, 50, 0]) {
          list.push({
            id: `vol-${v}`,
            group: 'Built-in 2W Speakers',
            title: v === 0 ? 'Mute Monitor Speakers (0%)' : `Set Speaker Volume to ${v}%`,
            subtitle: 'Hardware VCP 0x62 over Apple Silicon I²C',
            icon: <Volume2 className="h-4 w-4 text-[#34D399]" />,
            run: () => void writeVcp(external.displayId, 0x62, v),
          });
        }
      }
    }

    // 3. System & Navigation
    list.push(
      {
        id: 'sys-probe',
        group: 'Hardware Tools',
        title: 'Probe Apple Silicon I²C DDC/CI Bus',
        subtitle: 'Tests live WD215I09 I²C responsiveness & latency',
        icon: <Wifi className="h-4 w-4 text-[#34D399]" />,
        run: () => void runDdcProbe(),
      },
      {
        id: 'sys-scan',
        group: 'Hardware Tools',
        title: 'Rescan Connected macOS Displays',
        subtitle: 'Refreshes CoreGraphics topology and hardware VCP values',
        icon: <RefreshCw className="h-4 w-4 text-[#F5A524]" />,
        run: () => void refreshDisplays(),
      },
      {
        id: 'sys-reset-lut',
        group: 'Hardware Tools',
        title: 'Restore Native ColorSync LUT',
        subtitle: 'Resets Gamma, Black Level & Warmth tables to defaults',
        icon: <RotateCcw className="h-4 w-4 text-[#FAFAFA]" />,
        run: () => void resetColorTables(),
      },
      {
        id: 'nav-stage',
        group: 'Navigation',
        title: 'Go to Spatial Stage',
        subtitle: '⌘1 · Desk topology & quick controls',
        icon: <Layers className="h-4 w-4 text-[#8A8F98]" />,
        run: () => setActiveNav('overview'),
      },
      {
        id: 'nav-osd',
        group: 'Navigation',
        title: 'Go to Hardware OSD & VCP Explorer',
        subtitle: '⌘2 · Brightness, Contrast, RGB, Speakers, Sharpness, Power',
        icon: <Cpu className="h-4 w-4 text-[#8A8F98]" />,
        run: () => setActiveNav('hardware-osd'),
      },
      {
        id: 'nav-hub',
        group: 'Navigation',
        title: 'Go to USB-C Hub Auto-Main & Schedule',
        subtitle: '⌘3 · Hot-plug automation & Day/Night schedule',
        icon: <Usb className="h-4 w-4 text-[#8A8F98]" />,
        run: () => setActiveNav('auto-main'),
      },
    );

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [
    profiles,
    external,
    query,
    applyProfile,
    promoteMain,
    toggleMirroring,
    setBrightnessWarmth,
    writeVcp,
    runDdcProbe,
    refreshDisplays,
    resetColorTables,
    setActiveNav,
  ]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  if (!open) return null;

  const execute = (item: CommandItem) => {
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-20 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#121318] shadow-[0_28px_80px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#F5A524]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setCursor((c) => (items.length > 0 ? (c + 1) % items.length : 0));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setCursor((c) => (items.length > 0 ? (c - 1 + items.length) % items.length : 0));
              }
              if (e.key === 'Enter' && items[cursor]) {
                e.preventDefault();
                execute(items[cursor]);
              }
            }}
            placeholder="Type a profile, brightness %, speaker volume, or command..."
            className="flex-1 bg-transparent text-sm text-[#FAFAFA] placeholder-[#8A8F98] outline-none"
          />
          <kbd className="rounded border border-white/10 bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] text-[#8A8F98]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8A8F98]">
              No matching commands found.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setCursor(idx)}
                onClick={() => execute(item)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  idx === cursor ? 'bg-[#F5A524]/15 text-white' : 'text-[#FAFAFA] hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0C0F]">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{item.title}</div>
                    <div className="truncate text-[11px] text-[#8A8F98]">{item.subtitle}</div>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-white/[0.05] px-2 py-0.5 text-[10px] text-[#8A8F98]">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
