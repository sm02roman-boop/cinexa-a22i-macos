import React from 'react';
import {
  ArrowRight,
  Flame,
  RotateCcw,
  Star,
  Sun,
  Usb,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { DisplayCanvas } from '@/components/DisplayCanvas';
import { AppleToggle } from '@/components/AppleToggle';
import { PillSlider } from '@/components/PillSlider';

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

  const externalDisplay = displays.find((d) => !d.isBuiltin) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">Display Studio</h1>
          <p className="mt-1 text-xs text-[#8E98AA]">
            Native macOS display arrangement, USB-C hub auto-main promotion, and BetterDisplay-style luminance controls for Walton CiNEXA A22i.
          </p>
        </div>
        {externalDisplay && !externalDisplay.isMain && (
          <button
            type="button"
            onClick={() => void promoteMain(externalDisplay.displayId)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0A84FF] px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(10,132,255,0.35)] transition-colors hover:bg-[#2a96ff]"
          >
            <Star className="h-3.5 w-3.5 fill-white" />
            <span>Set {externalDisplay.name} as Main Display</span>
          </button>
        )}
      </div>

      {/* Live Visual Display Arrangement Canvas */}
      <section className="mac-card-hero p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Display Arrangement</h2>
            <p className="text-xs text-[#8E98AA]">
              CoreGraphics display topology — origin (0, 0) defines your macOS Main Display
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('auto-main')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0A84FF] hover:text-[#4aa6ff]"
          >
            <span>Configure USB Hub Rules</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <DisplayCanvas
          displays={displays}
          selectedDisplayId={selectedDisplay?.displayId ?? null}
          externalPosition={autoMainRule.externalPosition}
          onSelect={setSelectedDisplayId}
          onPromoteMain={(id) => void promoteMain(id)}
        />
      </section>

      {/* Bento Grid: USB Hub Auto-Main + BetterDisplay Control Center */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* USB Hub Auto Main Display Card */}
        <section className="mac-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#30D158]/15 text-[#30D158]">
                  <Usb className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#F5F7FA]">
                    USB Hub Auto Main Display
                  </h2>
                  <p className="text-xs text-[#8E98AA]">
                    Auto-switch Main Display on plug-in
                  </p>
                </div>
              </div>
              <AppleToggle
                checked={autoMainRule.enabled}
                onChange={(v) => void saveAutoMainRule({ ...autoMainRule, enabled: v })}
                label="Enable Auto Main Display on USB Hub connect"
              />
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#9BA4B5]">
              When your USB-C hub connects the <span className="font-medium text-[#F5F7FA]">Walton CiNEXA A22i (WD215I09)</span>, CiNEXA Studio waits{' '}
              <span className="font-mono text-[#F5F7FA]">{autoMainRule.settleDelayMs}ms</span> for link stabilization, then moves the macOS menu bar &amp; Dock to it automatically.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-white/[0.07] pt-4 text-xs">
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8E98AA]">Match Rule</div>
              <div className="mt-0.5 font-medium capitalize text-[#F5F7FA]">
                {autoMainRule.matchMode.replace('_', ' ')}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8E98AA]">Placement</div>
              <div className="mt-0.5 font-medium capitalize text-[#F5F7FA]">
                {autoMainRule.externalPosition} Built-in
              </div>
            </div>
          </div>
        </section>

        {/* BetterDisplay-Style Quick Brightness & Eye-Care Control Center */}
        <section className="mac-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">
                Quick Luminance &amp; Eye-Care
              </h2>
              <p className="text-xs text-[#8E98AA]">
                Smooth CoreGraphics LUT dimming — works reliably even through USB-C hubs
              </p>
            </div>
            <button
              type="button"
              onClick={() => void resetColorTables()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#9BA4B5] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset LUT</span>
            </button>
          </div>

          <div className="space-y-5">
            <PillSlider
              label="Display Brightness (Gamma Dimming)"
              subtitle={
                selectedDisplay
                  ? `Active target: ${selectedDisplay.name}`
                  : 'Connect macOS runtime to adjust live brightness'
              }
              value={selectedDisplay?.brightnessPercent ?? 100}
              min={15}
              max={100}
              accentColor="#0A84FF"
              icon={<Sun className="h-4 w-4 text-[#0A84FF]" />}
              disabled={!selectedDisplay}
              onCommit={(val) => {
                if (selectedDisplay) {
                  void setBrightnessWarmth(
                    selectedDisplay.displayId,
                    val,
                    selectedDisplay.warmthPercent,
                  );
                }
              }}
            />

            <PillSlider
              label="CiNEXA Eye-Care Warmth (Low Blue Light)"
              subtitle="Softens high-energy blue light for long coding & reading sessions"
              value={selectedDisplay?.warmthPercent ?? 0}
              min={0}
              max={100}
              accentColor="#FF9F0A"
              icon={<Flame className="h-4 w-4 text-[#FF9F0A]" />}
              disabled={!selectedDisplay}
              onCommit={(val) => {
                if (selectedDisplay) {
                  void setBrightnessWarmth(
                    selectedDisplay.displayId,
                    selectedDisplay.brightnessPercent,
                    val,
                  );
                }
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
