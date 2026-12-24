import React, { useState } from 'react';
import { Contrast, Eye, Flame, Moon, RotateCcw, Sliders, Sun, Sunset } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { OpticalScrubber } from '@/components/OpticalScrubber';

const OPTICAL_PRESETS = [
  { name: 'Reference Daylight', brightness: 100, warmth: 0, gamma: 100, black: 0, icon: Sun, desc: 'Native ColorSync curve' },
  { name: 'Studio Focus', brightness: 84, warmth: 14, gamma: 105, black: 0, icon: Eye, desc: 'Crisp all-day office contrast' },
  { name: 'Amber Reading', brightness: 70, warmth: 40, gamma: 100, black: 4, icon: Sunset, desc: 'CiNEXA Eye-Care low blue light' },
  { name: 'Darkroom Night', brightness: 45, warmth: 58, gamma: 92, black: -4, icon: Moon, desc: 'Ultra-low glare midnight LUT' },
];

export const ImageEyeCarePage: React.FC = () => {
  const { selectedDisplay, setBrightnessWarmth, resetColorTables } = useDisplays();
  const [previewB, setPreviewB] = useState(selectedDisplay?.brightnessPercent ?? 88);
  const [previewW, setPreviewW] = useState(selectedDisplay?.warmthPercent ?? 12);
  const [previewG, setPreviewG] = useState(Math.round((selectedDisplay?.gammaLut ?? 1.0) * 100));
  const [previewBl, setPreviewBl] = useState(selectedDisplay?.blackLevelLut ?? 0);

  const curB = selectedDisplay?.brightnessPercent ?? previewB;
  const curW = selectedDisplay?.warmthPercent ?? previewW;
  const curG = Math.round((selectedDisplay?.gammaLut ?? previewG / 100) * 100);
  const curBl = selectedDisplay?.blackLevelLut ?? previewBl;

  const commitAll = (b: number, w: number, gPct: number, bl: number) => {
    setPreviewB(b);
    setPreviewW(w);
    setPreviewG(gPct);
    setPreviewBl(bl);
    if (selectedDisplay) {
      void setBrightnessWarmth(selectedDisplay.displayId, b, w, gPct / 100, bl);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">
            Optics · Gamma · Eye-Care
          </h1>
          <p className="mt-1 text-xs text-[#8A8F98]">
            Hardware Backlight DDC + 256-entry CoreGraphics GPU LUT for Gamma, Black Level shadow lift, and Low Blue Light warmth.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPreviewB(100);
            setPreviewW(0);
            setPreviewG(100);
            setPreviewBl(0);
            void resetColorTables();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141519] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] hover:border-[#F5A524]/50"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#F5A524]" />
          <span>Restore ColorSync LUT</span>
        </button>
      </div>

      <section className="studio-surface grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
        <OpticalScrubber
          label="Combined Luminance"
          caption="Hardware backlight DDC (0x10) + smooth GPU dimming"
          value={curB}
          min={15}
          max={100}
          accent="chalk"
          icon={<Sun className="h-4 w-4 text-[#FAFAFA]" />}
          onChangeLive={setPreviewB}
          onCommit={(val) => commitAll(val, curW, curG, curBl)}
        />

        <OpticalScrubber
          label="CiNEXA Eye-Care Warmth"
          caption="Low Blue Light attenuation curve"
          value={curW}
          min={0}
          max={100}
          accent="amber"
          icon={<Flame className="h-4 w-4 text-[#F5A524]" />}
          onChangeLive={setPreviewW}
          onCommit={(val) => commitAll(curB, val, curG, curBl)}
        />

        <OpticalScrubber
          label="Gamma Transfer Curve (GPU LUT)"
          caption="100% = native 1.00 · adjust midtone brightness curve"
          value={curG}
          min={60}
          max={220}
          accent="amber"
          icon={<Sliders className="h-4 w-4 text-[#F5A524]" />}
          onChangeLive={setPreviewG}
          onCommit={(val) => commitAll(curB, curW, val, curBl)}
        />

        <OpticalScrubber
          label="Black Level / Shadow Lift (GPU LUT)"
          caption="Deepen blacks (-) or lift dark shadows (+)"
          value={curBl}
          min={-25}
          max={25}
          accent="mint"
          icon={<Contrast className="h-4 w-4 text-[#34D399]" />}
          onChangeLive={setPreviewBl}
          onCommit={(val) => commitAll(curB, curW, curG, val)}
        />
      </section>

      <section className="studio-surface p-5">
        <h2 className="text-sm font-semibold text-[#FAFAFA]">Calibrated Optical Presets</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OPTICAL_PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  commitAll(preset.brightness, preset.warmth, preset.gamma, preset.black)
                }
                className="flex flex-col items-start rounded-2xl border border-white/[0.08] bg-[#0B0C0F] p-4 text-left transition-all hover:border-[#F5A524]/60"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#16181E] text-[#F5A524]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 text-sm font-semibold text-[#FAFAFA]">{preset.name}</div>
                <div className="mt-0.5 text-[11px] text-[#8A8F98]">{preset.desc}</div>
                <div className="mt-3 font-mono text-[11px] text-[#F5A524]">
                  {preset.brightness}% · {preset.warmth}% Warm · γ{(preset.gamma / 100).toFixed(2)}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
