import React from 'react';
import { Eye, Flame, Moon, RotateCcw, Sun, Sunset } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { PillSlider } from '@/components/PillSlider';

const EYE_CARE_PRESETS = [
  { name: 'Daylight Neutral', brightness: 100, warmth: 0, icon: Sun, desc: 'Native ColorSync white point' },
  { name: 'Office Focus', brightness: 82, warmth: 15, icon: Eye, desc: 'Balanced 8-hour desk clarity' },
  { name: 'Warm Reading', brightness: 70, warmth: 38, icon: Sunset, desc: 'CiNEXA Low Blue Light reading' },
  { name: 'Late Night Dim', brightness: 45, warmth: 60, icon: Moon, desc: 'Low-glare dark room LUT' },
];

export const ImageEyeCarePage: React.FC = () => {
  const { selectedDisplay, setBrightnessWarmth, resetColorTables } = useDisplays();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
            Image &amp; Eye-Care
          </h1>
          <p className="mt-1 text-xs text-[#8E98AA]">
            BetterDisplay-style CoreGraphics LUT dimming and Low Blue Light warmth—works seamlessly over USB-C hubs without hardware DDC flickering.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void resetColorTables()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161A23] px-3.5 py-2 text-xs font-medium text-[#F5F7FA] hover:bg-[#1E2430]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#0A84FF]" />
          <span>Restore Native ColorSync</span>
        </button>
      </div>

      <section className="mac-card p-6 space-y-6">
        <PillSlider
          label="Luminance / Software Gamma Dimming"
          subtitle="Applies smooth 256-entry RGB gamma scaling directly via CoreGraphics"
          value={selectedDisplay?.brightnessPercent ?? 100}
          min={15}
          max={100}
          accentColor="#0A84FF"
          icon={<Sun className="h-4 w-4 text-[#0A84FF]" />}
          disabled={!selectedDisplay}
          onCommit={(val) => {
            if (selectedDisplay) {
              void setBrightnessWarmth(selectedDisplay.displayId, val, selectedDisplay.warmthPercent);
            }
          }}
        />

        <PillSlider
          label="CiNEXA Eye-Care Warmth (Low Blue Light)"
          subtitle="Attenuates blue spectrum emission while preserving text sharpness"
          value={selectedDisplay?.warmthPercent ?? 0}
          min={0}
          max={100}
          accentColor="#FF9F0A"
          icon={<Flame className="h-4 w-4 text-[#FF9F0A]" />}
          disabled={!selectedDisplay}
          onCommit={(val) => {
            if (selectedDisplay) {
              void setBrightnessWarmth(selectedDisplay.displayId, selectedDisplay.brightnessPercent, val);
            }
          }}
        />
      </section>

      <section className="mac-card p-5">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Quick Eye-Care Presets</h2>
        <p className="mt-0.5 text-xs text-[#8E98AA]">
          One-click calibrated LUT combinations for your Walton CiNEXA A22i
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {EYE_CARE_PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.name}
                type="button"
                disabled={!selectedDisplay}
                onClick={() => {
                  if (selectedDisplay) {
                    void setBrightnessWarmth(
                      selectedDisplay.displayId,
                      preset.brightness,
                      preset.warmth,
                    );
                  }
                }}
                className="flex flex-col items-start rounded-2xl border border-white/10 bg-[#0C0E13]/85 p-4 text-left transition-all hover:border-[#0A84FF]/60 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-[#FF9F0A]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 text-sm font-semibold text-[#F5F7FA]">{preset.name}</div>
                <div className="mt-0.5 text-[11px] text-[#8E98AA]">{preset.desc}</div>
                <div className="mt-3 font-mono text-[11px] text-[#9BA4B5]">
                  {preset.brightness}% Bright · {preset.warmth}% Warm
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
