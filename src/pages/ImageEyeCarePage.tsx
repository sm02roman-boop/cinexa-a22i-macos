import React, { useState } from 'react';
import { Eye, Flame, Moon, RotateCcw, Sun, Sunset } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { OpticalScrubber } from '@/components/OpticalScrubber';

const OPTICAL_PRESETS = [
  { name: 'Reference Daylight', brightness: 100, warmth: 0, icon: Sun, desc: 'Native ColorSync curve' },
  { name: 'Studio Focus', brightness: 84, warmth: 14, icon: Eye, desc: 'Crisp all-day office contrast' },
  { name: 'Amber Reading', brightness: 70, warmth: 40, icon: Sunset, desc: 'CiNEXA Eye-Care low blue light' },
  { name: 'Darkroom Night', brightness: 42, warmth: 62, icon: Moon, desc: 'Ultra-low glare midnight LUT' },
];

export const ImageEyeCarePage: React.FC = () => {
  const { selectedDisplay, setBrightnessWarmth, resetColorTables } = useDisplays();
  const [previewB, setPreviewB] = useState(selectedDisplay?.brightnessPercent ?? 88);
  const [previewW, setPreviewW] = useState(selectedDisplay?.warmthPercent ?? 12);

  const curB = selectedDisplay?.brightnessPercent ?? previewB;
  const curW = selectedDisplay?.warmthPercent ?? previewW;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">Optics &amp; Eye-Care</h1>
          <p className="mt-1 text-xs text-[#8A8F98]">
            Precision 256-entry CoreGraphics LUT luminance dimming and Low Blue Light warmth—works even through USB-C hubs that block DDC/CI.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPreviewB(100);
            setPreviewW(0);
            void resetColorTables();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141519] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] hover:border-[#F5A524]/50"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#F5A524]" />
          <span>Restore ColorSync LUT</span>
        </button>
      </div>

      <section className="studio-surface space-y-4 p-5">
        <OpticalScrubber
          label="Luminance / Software Gamma Dimming"
          caption="Smooth CoreGraphics RGB transfer table scaling"
          value={curB}
          min={15}
          max={100}
          accent="chalk"
          icon={<Sun className="h-4 w-4 text-[#FAFAFA]" />}
          onChangeLive={setPreviewB}
          onCommit={(val) => {
            setPreviewB(val);
            if (selectedDisplay) {
              void setBrightnessWarmth(selectedDisplay.displayId, val, curW);
            }
          }}
        />

        <OpticalScrubber
          label="CiNEXA Eye-Care Warmth (Low Blue Light)"
          caption="Blue-channel attenuation curve preserving text clarity"
          value={curW}
          min={0}
          max={100}
          accent="amber"
          icon={<Flame className="h-4 w-4 text-[#F5A524]" />}
          onChangeLive={setPreviewW}
          onCommit={(val) => {
            setPreviewW(val);
            if (selectedDisplay) {
              void setBrightnessWarmth(selectedDisplay.displayId, curB, val);
            }
          }}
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
                onClick={() => {
                  setPreviewB(preset.brightness);
                  setPreviewW(preset.warmth);
                  if (selectedDisplay) {
                    void setBrightnessWarmth(
                      selectedDisplay.displayId,
                      preset.brightness,
                      preset.warmth,
                    );
                  }
                }}
                className="flex flex-col items-start rounded-2xl border border-white/[0.08] bg-[#0B0C0F] p-4 text-left transition-all hover:border-[#F5A524]/60"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#16181E] text-[#F5A524]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 text-sm font-semibold text-[#FAFAFA]">{preset.name}</div>
                <div className="mt-0.5 text-[11px] text-[#8A8F98]">{preset.desc}</div>
                <div className="mt-3 font-mono text-[11px] text-[#F5A524]">
                  {preset.brightness}% · {preset.warmth}% Warm
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
