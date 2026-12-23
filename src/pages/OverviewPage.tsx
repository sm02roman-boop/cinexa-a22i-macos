import React, { useState } from 'react';
import { Flame, RotateCcw, Sun, Usb } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { SpatialDeskStage } from '@/components/SpatialDeskStage';
import { OpticalScrubber } from '@/components/OpticalScrubber';
import { AppleToggle } from '@/components/AppleToggle';

export const OverviewPage: React.FC = () => {
  const {
    displays,
    selectedDisplay,
    setSelectedDisplayId,
    autoMainRule,
    saveAutoMainRule,
    promoteMain,
    setBrightnessWarmth,
    resetColorTables,
    setActiveNav,
  } = useDisplays();

  // Live optical preview state so the Spatial Desk Stage screen responds smoothly as you scrub
  const [liveBrightness, setLiveBrightness] = useState(
    selectedDisplay?.brightnessPercent ?? 88,
  );
  const [liveWarmth, setLiveWarmth] = useState(selectedDisplay?.warmthPercent ?? 12);

  const effectiveBrightness = selectedDisplay?.brightnessPercent ?? liveBrightness;
  const effectiveWarmth = selectedDisplay?.warmthPercent ?? liveWarmth;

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

      {/* Asymmetric Precision Studio Deck */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Optical Fader Deck */}
        <section className="studio-surface p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Optical Control Deck
              </h2>
              <p className="text-xs text-[#8A8F98]">
                256-entry CoreGraphics LUT dimming &amp; CiNEXA Eye-Care warmth — USB-C hub safe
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
                selectedDisplay
                  ? `Active: ${selectedDisplay.name}`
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
                if (selectedDisplay) {
                  void setBrightnessWarmth(selectedDisplay.displayId, v, effectiveWarmth);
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
                if (selectedDisplay) {
                  void setBrightnessWarmth(selectedDisplay.displayId, effectiveBrightness, v);
                }
              }}
            />
          </div>
        </section>

        {/* Right: USB-C Hub Auto-Main Console */}
        <section className="studio-surface flex flex-col justify-between p-5 lg:col-span-5">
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

            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D0E12] px-3.5 py-2.5 text-xs">
                <span className="text-[#8A8F98]">Target Monitor</span>
                <span className="font-mono font-semibold text-[#FAFAFA]">CiNEXA A22i</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D0E12] px-3.5 py-2.5 text-xs">
                <span className="text-[#8A8F98]">Match Mode</span>
                <span className="font-mono capitalize text-[#34D399]">
                  {autoMainRule.matchMode.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D0E12] px-3.5 py-2.5 text-xs">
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
            Configure USB-C Hub Trigger Rules →
          </button>
        </section>
      </div>
    </div>
  );
};
