import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  Flame,
  RotateCcw,
  Sun,
  Usb,
  Volume2,
  X,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { SpatialDeskStage } from '@/components/SpatialDeskStage';
import { OpticalScrubber } from '@/components/OpticalScrubber';
import { AppleToggle } from '@/components/AppleToggle';

export const OverviewPage: React.FC = () => {
  const {
    displays,
    selectedDisplay,
    setSelectedDisplayId,
    profiles,
    autoMainRule,
    preferences,
    saveAutoMainRule,
    savePreferences,
    promoteMain,
    setBrightnessWarmth,
    writeVcp,
    applyProfile,
    resetColorTables,
    setActiveNav,
  } = useDisplays();

  const external = displays.find((d) => !d.isBuiltin) ?? null;
  const target = external ?? selectedDisplay;

  const [liveBrightness, setLiveBrightness] = useState(target?.brightnessPercent ?? 88);
  const [liveWarmth, setLiveWarmth] = useState(target?.warmthPercent ?? 12);
  const [checklistDismissed, setChecklistDismissed] = useState(() => {
    try {
      return localStorage.getItem('cinexa_studio.checklist_hidden') === '1';
    } catch {
      return false;
    }
  });

  const effectiveBrightness = target?.brightnessPercent ?? liveBrightness;
  const effectiveWarmth = target?.warmthPercent ?? liveWarmth;

  const dismissChecklist = () => {
    setChecklistDismissed(true);
    try {
      localStorage.setItem('cinexa_studio.checklist_hidden', '1');
    } catch {
      // ignore
    }
  };

  const setupItems = [
    {
      done: Boolean(external?.ddcSupported),
      label: 'WD215I09 I²C DDC/CI Verified',
      actionLabel: 'Check Hardware OSD',
      action: () => setActiveNav('hardware-osd'),
    },
    {
      done: autoMainRule.enabled,
      label: 'USB-C Hub Auto-Main Armed',
      actionLabel: 'Enable',
      action: () => void saveAutoMainRule({ ...autoMainRule, enabled: true }),
    },
    {
      done: preferences.launchAtLogin,
      label: 'Launch at macOS Login',
      actionLabel: 'Enable',
      action: () => void savePreferences({ ...preferences, launchAtLogin: true }),
    },
    {
      done: Boolean(autoMainRule.applyProfileOnConnect),
      label: 'Auto-Apply Desk Profile on Hub Connect',
      actionLabel: 'Link Studio Desk',
      action: () =>
        void saveAutoMainRule({ ...autoMainRule, applyProfileOnConnect: 'preset-studio-desk' }),
    },
  ];
  const allComplete = setupItems.every((s) => s.done);

  return (
    <div className="space-y-5">
      {/* Centerpiece: Interactive Spatial Desk Stage */}
      <SpatialDeskStage
        displays={displays}
        selectedDisplayId={selectedDisplay?.displayId ?? null}
        externalPosition={autoMainRule.externalPosition}
        autoMainEnabled={autoMainRule.enabled}
        previewBrightness={liveBrightness}
        previewWarmth={liveWarmth}
        onSelect={setSelectedDisplayId}
        onPromoteMain={(id) => void promoteMain(id)}
        onChangePosition={(pos) =>
          void saveAutoMainRule({ ...autoMainRule, externalPosition: pos })
        }
      />

      {/* 1-Click Quick Profile Switcher Strip right on Stage */}
      {profiles.length > 0 && (
        <section className="studio-surface p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-[#F5A524]" />
              <span className="text-xs font-semibold text-[#FAFAFA]">
                1-Click WD215I09 Presets
              </span>
              <span className="hidden font-mono text-[10px] text-[#8A8F98] sm:inline">
                Press ⌘K anywhere for Spotlight launcher
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('profiles')}
              className="text-[11px] font-medium text-[#F5A524] hover:underline"
            >
              Manage Profiles →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {profiles.slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!target}
                onClick={() => target && void applyProfile(p.id, target.displayId)}
                className="flex flex-col items-start rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3 py-2.5 text-left transition-all hover:border-[#F5A524]/60 hover:bg-[#14151B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F5A524]">
                  {p.badge}
                </span>
                <span className="mt-0.5 line-clamp-1 text-xs font-semibold text-[#FAFAFA]">
                  {p.name}
                </span>
                <span className="mt-1 font-mono text-[10px] text-[#8A8F98]">
                  {p.brightnessPercent}% · {p.warmthPercent}%W
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Asymmetric Precision Studio Deck */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Optical & Audio Fader Deck */}
        <section className="studio-surface p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Live Display &amp; Audio Deck
              </h2>
              <p className="text-xs text-[#8A8F98]">
                {external?.ddcSupported
                  ? 'Apple Silicon I²C Hardware DDC/CI active + 256-LUT Eye-Care'
                  : '256-entry CoreGraphics LUT dimming & CiNEXA Eye-Care warmth'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveBrightness(100);
                setLiveWarmth(0);
                void resetColorTables();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0D0E12] px-3 py-1 text-[11px] font-medium text-[#8A8F98] transition-colors hover:border-white/25 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Zero LUT</span>
            </button>
          </div>

          <div className="space-y-3.5">
            <OpticalScrubber
              label="Luminance Fader"
              caption={
                target
                  ? `${target.name} · ${target.ddcSupported ? 'Hardware Backlight 0x10' : 'GPU LUT'}`
                  : 'Scrub to preview screen optics · applies live on macOS'
              }
              value={effectiveBrightness}
              min={15}
              max={100}
              accent="chalk"
              icon={<Sun className="h-4 w-4 text-[#FAFAFA]" />}
              onChangeLive={(v) => setLiveBrightness(v)}
              onCommit={(v) => {
                setLiveBrightness(v);
                if (target) {
                  void setBrightnessWarmth(
                    target.displayId,
                    v,
                    effectiveWarmth,
                    target.gammaLut,
                    target.blackLevelLut,
                  );
                }
              }}
            />

            <OpticalScrubber
              label="Eye-Care Warmth Dial"
              caption="Attenuates blue light spectrum for extended macOS sessions"
              value={effectiveWarmth}
              min={0}
              max={100}
              accent="amber"
              icon={<Flame className="h-4 w-4 text-[#F5A524]" />}
              onChangeLive={(v) => setLiveWarmth(v)}
              onCommit={(v) => {
                setLiveWarmth(v);
                if (target) {
                  void setBrightnessWarmth(
                    target.displayId,
                    effectiveBrightness,
                    v,
                    target.gammaLut,
                    target.blackLevelLut,
                  );
                }
              }}
            />

            {external?.ddcSupported && external.volumePercent !== null && (
              <OpticalScrubber
                label="Built-in 2W Speaker Volume (0x62)"
                caption="Live hardware audio control on Walton CiNEXA A22i"
                value={external.volumePercent}
                min={0}
                max={100}
                accent="mint"
                icon={<Volume2 className="h-4 w-4 text-[#34D399]" />}
                onCommit={(v) => void writeVcp(external.displayId, 0x62, v)}
              />
            )}
          </div>
        </section>

        {/* Right: USB-C Hub Auto-Main Console + Smart Setup Checklist */}
        <div className="space-y-5 lg:col-span-5">
          <section className="studio-surface flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#34D399]/30 bg-[#34D399]/12 text-[#34D399]">
                    <Usb className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#FAFAFA]">
                      USB-C Hub Auto-Main
                    </h2>
                    <p className="text-xs text-[#8A8F98]">Hot-plug menu bar automation</p>
                  </div>
                </div>
                <AppleToggle
                  checked={autoMainRule.enabled}
                  onChange={(v) => void saveAutoMainRule({ ...autoMainRule, enabled: v })}
                  label="Toggle USB-C Hub Auto-Main"
                />
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D0E12] px-3.5 py-2 text-xs">
                  <span className="text-[#8A8F98]">Target Monitor</span>
                  <span className="font-mono font-semibold text-[#FAFAFA]">
                    {external?.name ?? 'CiNEXA A22i'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D0E12] px-3.5 py-2 text-xs">
                  <span className="text-[#8A8F98]">Auto Un-Mirror</span>
                  <span className="font-mono text-[#34D399]">
                    {autoMainRule.autoUnmirrorOnConnect ? 'Enabled' : 'Manual'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D0E12] px-3.5 py-2 text-xs">
                  <span className="text-[#8A8F98]">Hub Settle Delay</span>
                  <span className="font-mono text-[#F5A524]">{autoMainRule.settleDelayMs} ms</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveNav('auto-main')}
              className="mt-4 w-full rounded-xl border border-white/10 bg-[#181920] py-2.5 text-xs font-semibold text-[#FAFAFA] transition-colors hover:border-[#F5A524]/50 hover:text-[#F5A524]"
            >
              Configure Hub Rules &amp; Day/Night Schedule →
            </button>
          </section>

          {/* Smart Quick Setup Checklist (Zero Friction Onboarding) */}
          {!checklistDismissed && !allComplete && (
            <section className="studio-surface p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#FAFAFA]">Quick Setup Checklist</span>
                <button
                  type="button"
                  onClick={dismissChecklist}
                  className="text-[#8A8F98] hover:text-white"
                  title="Dismiss checklist"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {setupItems.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#0D0E12] px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 text-[#FAFAFA]">
                      {item.done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 shrink-0 text-[#8A8F98]" />
                      )}
                      <span className={item.done ? 'text-[#8A8F98] line-through' : ''}>
                        {item.label}
                      </span>
                    </span>
                    {!item.done && (
                      <button
                        type="button"
                        onClick={item.action}
                        className="shrink-0 rounded-full bg-[#F5A524]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5A524] hover:bg-[#F5A524]/25"
                      >
                        {item.actionLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
