import React from 'react';
import { useDisplays } from '@/context/DisplayContext';

export const AboutPage: React.FC = () => {
  const { metadata } = useDisplays();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">About</h1>
        <p className="mt-1 text-xs text-[#8E98AA]">
          Application identity, macOS display engine metadata, and developer credit.
        </p>
      </div>

      <section className="mac-card-hero p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0A84FF] to-[#BF5AF2] text-2xl font-bold text-white shadow-lg">
            C
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-[#F5F7FA]">CiNEXA Studio</h2>
            <div className="text-sm font-medium text-[#0A84FF]">
              Walton CiNEXA A22i (WD215I09) · macOS Edition
            </div>
            <p className="mt-1 text-xs text-[#9BA4B5]">
              BetterDisplay-inspired native macOS display manager with automatic Main Display switching on USB-C hub connect.
            </p>
          </div>
        </div>
      </section>

      <section className="mac-card p-5">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl bg-[#0C0E13]/85 p-3.5">
            <dt className="text-[#8E98AA]">Version</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-[#F5F7FA]">
              {metadata?.version ? `v${metadata.version}` : '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-[#0C0E13]/85 p-3.5">
            <dt className="text-[#8E98AA]">Target Hardware</dt>
            <dd className="mt-1 font-medium text-[#F5F7FA]">
              {metadata?.targetMonitor ?? 'Walton CiNEXA A22i (WD215I09)'}
            </dd>
          </div>
          <div className="rounded-xl bg-[#0C0E13]/85 p-3.5">
            <dt className="text-[#8E98AA]">Engine</dt>
            <dd className="mt-1 font-mono text-[#0A84FF]">
              {metadata?.ddcEngine ?? 'CoreGraphics'}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4 text-xs">
          <span className="text-[#8E98AA]">
            Built with Rust, Tauri 2, macOS CoreGraphics, React 19 &amp; TypeScript
          </span>
          <span className="text-sm font-medium text-[#F5F7FA]">Made with love Roman</span>
        </div>
      </section>
    </div>
  );
};
