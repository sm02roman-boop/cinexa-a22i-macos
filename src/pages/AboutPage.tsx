import React from 'react';
import { useDisplays } from '@/context/DisplayContext';

export const AboutPage: React.FC = () => {
  const { metadata } = useDisplays();

  return (
    <div className="space-y-5">
      <section className="studio-surface p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5A524]/40 bg-[#F5A524]/15 font-mono text-xl font-bold text-[#F5A524]">
            A22
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">CiNEXA Studio</h1>
            <div className="text-sm font-medium text-[#F5A524]">
              Walton CiNEXA A22i (WD215I09) · macOS Spatial Display Studio
            </div>
            <p className="mt-1 text-xs text-[#8A8F98]">
              Native macOS display manager with USB-C Hub Auto Main Display switching, Spatial Desk arrangement, HiDPI / 100Hz switching, and 256-LUT Eye-Care dimming.
            </p>
          </div>
        </div>
      </section>

      <section className="studio-surface p-5">
        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C0F] p-3.5">
            <dt className="text-[#8A8F98]">Version</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-[#FAFAFA]">
              {metadata?.version ? `v${metadata.version}` : '—'}
            </dd>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C0F] p-3.5">
            <dt className="text-[#8A8F98]">Target Monitor</dt>
            <dd className="mt-1 font-medium text-[#FAFAFA]">
              {metadata?.targetMonitor ?? 'Walton CiNEXA A22i (WD215I09)'}
            </dd>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C0F] p-3.5">
            <dt className="text-[#8A8F98]">Engine</dt>
            <dd className="mt-1 font-mono text-[#34D399]">
              {metadata?.ddcEngine ?? 'CoreGraphics'}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4 text-xs">
          <span className="text-[#8A8F98]">
            Rust · Tauri 2 · macOS CoreGraphics · React 19 · TypeScript
          </span>
          <span className="text-sm font-medium text-[#FAFAFA]">Made with love Roman</span>
        </div>
      </section>
    </div>
  );
};
