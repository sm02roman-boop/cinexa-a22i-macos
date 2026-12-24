import React, { useMemo, useState } from 'react';
import {
  Cable,
  Cpu,
  Lock,
  Palette,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { OpticalScrubber } from '@/components/OpticalScrubber';
import type { VcpCategory, VcpFeature } from '@/types/display';

const CATEGORIES: Array<{ id: VcpCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'picture', label: 'Picture' },
  { id: 'color', label: 'Color' },
  { id: 'audio', label: 'Audio' },
  { id: 'input', label: 'Input' },
  { id: 'display', label: 'Display' },
  { id: 'system', label: 'System' },
];

export const HardwareOsdPage: React.FC = () => {
  const {
    displays,
    selectedDisplay,
    busyVcp,
    previousVcpValues,
    readVcp,
    writeVcp,
    revertVcp,
    setBrightnessWarmth,
    runDdcProbe,
  } = useDisplays();

  const target =
    (selectedDisplay && !selectedDisplay.isBuiltin ? selectedDisplay : null) ??
    displays.find((d) => !d.isBuiltin) ??
    selectedDisplay;

  const features = target?.vcpFeatures ?? [];
  const ddcActive = Boolean(target && !target.isBuiltin && target.ddcSupported);

  const [subTab, setSubTab] = useState<'controls' | 'color' | 'system' | 'explorer'>('controls');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<VcpCategory | 'all'>('all');
  const [writableOnly, setWritableOnly] = useState(false);
  const [selectedCode, setSelectedCode] = useState<number>(0x10);
  const [writeDraft, setWriteDraft] = useState('');

  const byCode = (code: number): VcpFeature | null =>
    features.find((f) => f.code === code) ?? null;

  const filteredFeatures = useMemo(() => {
    const q = search.trim().toLowerCase();
    return features.filter((f) => {
      if (catFilter !== 'all' && f.category !== catFilter) return false;
      if (writableOnly && f.writeStatus !== 'supported') return false;
      if (q) {
        return (
          f.hexCode.toLowerCase().includes(q) ||
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [features, search, catFilter, writableOnly]);

  const activeFeature =
    features.find((f) => f.code === selectedCode) ?? filteredFeatures[0] ?? null;

  const handleDiscrete = (code: number, value: number) => {
    if (!target) return;
    void writeVcp(target.displayId, code, value);
  };

  const renderHardwareSlider = (
    code: number,
    fallbackLabel: string,
    fallbackDesc: string,
    accent: 'amber' | 'mint' | 'chalk' = 'amber',
  ) => {
    const f = byCode(code);
    const writable = Boolean(
      target && ddcActive && f && f.writeStatus === 'supported' && f.maxValue && f.maxValue > 0,
    );
    const prevVal = target ? previousVcpValues[`${target.displayId}:${code}`] : undefined;

    return (
      <div key={code} className="space-y-1.5">
        <OpticalScrubber
          label={`${f?.name ?? fallbackLabel} (${f?.hexCode ?? `0x${code.toString(16).toUpperCase()}`})`}
          caption={
            writable
              ? f?.description ?? fallbackDesc
              : f?.lastError ?? 'Requires live Apple Silicon IOAVService DDC/CI link to WD215I09'
          }
          value={f?.currentValue ?? 50}
          min={f?.minValue ?? 0}
          max={f?.maxValue ?? 100}
          unit={f?.maxValue === 100 ? '%' : ''}
          accent={accent}
          disabled={!writable || Boolean(busyVcp[code])}
          icon={<Sliders className="h-4 w-4 text-[#F5A524]" />}
          onCommit={(val) => {
            if (target && writable) {
              void writeVcp(target.displayId, code, val);
            }
          }}
        />
        {writable && prevVal !== undefined && target && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void revertVcp(target.displayId, code)}
              className="inline-flex items-center gap-1 text-[11px] text-[#8A8F98] hover:text-[#F5A524]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Revert to {prevVal}</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderDiscreteGroup = (
    code: number,
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    fallbackOptions: Array<{ code: number; label: string }>,
  ) => {
    const f = byCode(code);
    const writable = Boolean(target && ddcActive && f && f.writeStatus === 'supported');
    const options =
      f && f.supportedValues.length > 0
        ? f.supportedValues.map((v) => ({ code: v.code, label: v.label }))
        : fallbackOptions;

    return (
      <div className="rounded-2xl border border-white/[0.07] bg-[#0D0E12] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-[#16181E]">
              {icon}
            </div>
            <div>
              <div className="text-xs font-semibold text-[#FAFAFA]">{title}</div>
              <div className="text-[11px] text-[#8A8F98]">{subtitle}</div>
            </div>
          </div>
          <span className="rounded border border-white/10 bg-[#16181E] px-2 py-0.5 font-mono text-[10px] text-[#F5A524]">
            0x{code.toString(16).toUpperCase().padStart(2, '0')}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {options.map((opt) => {
            const active = f?.currentValue === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                disabled={!writable || Boolean(busyVcp[code])}
                onClick={() => handleDiscrete(code, opt.code)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'border-[#F5A524] bg-[#F5A524] text-[#09090B] font-bold'
                    : writable
                      ? 'border-white/10 bg-[#16181E] text-[#FAFAFA] hover:border-[#F5A524]/50'
                      : 'cursor-not-allowed border-white/[0.06] bg-[#131419] text-[#8A8F98]/60'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + DDC Status */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">
            Complete Hardware OSD &amp; VCP Control
          </h1>
          <p className="mt-1 text-xs text-[#8A8F98]">
            Full VESA MCCS 2.2a firmware control over Apple Silicon IOAVService I²C — Picture, Color, Audio (2W×2), Input Source, System OSD, and raw VCP Explorer.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
              ddcActive
                ? 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
                : 'border-[#F5A524]/35 bg-[#F5A524]/10 text-[#F5A524]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                ddcActive ? 'bg-[#34D399]' : 'bg-[#F5A524]'
              }`}
            />
            {ddcActive ? 'I²C DDC/CI Verified' : 'DDC/CI Standby'}
          </span>

          <button
            type="button"
            onClick={() => void runDdcProbe()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-3.5 py-1.5 text-xs font-bold text-[#09090B] hover:bg-[#f7b548]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Probe DDC/CI Bus</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.08] bg-[#121316] p-1">
        {(
          [
            { id: 'controls', label: 'Picture · Audio · Input' },
            { id: 'color', label: 'Color & RGB Calibration' },
            { id: 'system', label: 'Display Mode · Power · OSD' },
            { id: 'explorer', label: `VCP Register Explorer (${features.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === t.id
                ? 'bg-[#FAFAFA] text-[#09090B]'
                : 'text-[#8A8F98] hover:text-[#FAFAFA]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Picture, Built-in Speakers Audio & Input Source */}
      {subTab === 'controls' && (
        <div className="space-y-5">
          {/* Audio + Input Source Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="studio-surface space-y-4 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#FAFAFA]">
                    CiNEXA A22i Built-in Speakers (2W × 2)
                  </h2>
                  <p className="text-xs text-[#8A8F98]">
                    Hardware Audio Volume (0x62) &amp; Mute (0x8D)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={
                    !ddcActive ||
                    !(
                      byCode(0x8d)?.writeStatus === 'supported' ||
                      byCode(0x62)?.writeStatus === 'supported'
                    )
                  }
                  onClick={() => {
                    const muteFeat = byCode(0x8d);
                    if (muteFeat?.writeStatus === 'supported') {
                      handleDiscrete(0x8d, muteFeat.currentValue === 1 ? 2 : 1);
                      return;
                    }
                    const volFeat = byCode(0x62);
                    if (volFeat?.writeStatus === 'supported' && target) {
                      if ((volFeat.currentValue ?? 0) > 0) {
                        handleDiscrete(0x62, 0);
                      } else {
                        const prev = previousVcpValues[`${target.displayId}:${0x62}`] ?? 50;
                        handleDiscrete(0x62, prev > 0 ? prev : 50);
                      }
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0D0E12] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#F5A524]/50 disabled:opacity-40"
                >
                  {byCode(0x8d)?.currentValue === 1 || byCode(0x62)?.currentValue === 0 ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-[#FF453A]" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#34D399]" />
                      <span>Mute</span>
                    </>
                  )}
                </button>
              </div>
              {renderHardwareSlider(
                0x62,
                'Speaker Volume',
                'Internal speaker & 3.5mm audio-out level',
                'mint',
              )}
            </section>

            <section className="studio-surface p-5">
              {renderDiscreteGroup(
                0x60,
                'Input Source Switcher',
                'Switch active WD215I09 video port over DDC/CI',
                <Cable className="h-4 w-4 text-[#34D399]" />,
                [
                  { code: 0x11, label: 'HDMI-1' },
                  { code: 0x12, label: 'HDMI-2' },
                  { code: 0x0f, label: 'DisplayPort' },
                  { code: 0x1b, label: 'USB-C' },
                  { code: 0x01, label: 'VGA' },
                ],
              )}
            </section>
          </div>

          {/* Picture Hardware + Hybrid GPU LUT Sliders */}
          <section className="studio-surface p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#FAFAFA]">
                Picture Controls (Hardware DDC/CI + GPU LUT)
              </h2>
              <span className="font-mono text-[10px] text-[#8A8F98]">
                Auto-switches to macOS 256-LUT when firmware omits VCP 0x72 / 0x92
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {renderHardwareSlider(0x10, 'Hardware Backlight Brightness', 'Panel LED backlight level', 'chalk')}
              {renderHardwareSlider(0x12, 'Hardware Contrast', 'White peak vs black floor ratio', 'amber')}
              {renderHardwareSlider(0x87, 'Sharpness', 'Edge enhancement filter', 'amber')}

              {byCode(0x72)?.writeStatus === 'supported' ? (
                renderHardwareSlider(0x72, 'Hardware Gamma', 'Electro-optical transfer curve', 'amber')
              ) : (
                <OpticalScrubber
                  label="Gamma Curve (GPU 256-LUT)"
                  caption="Live macOS CoreGraphics LUT gamma (monitor firmware omits VCP 0x72)"
                  value={Math.round((target?.gammaLut ?? 1.0) * 100)}
                  min={60}
                  max={220}
                  unit="%"
                  accent="amber"
                  disabled={!target}
                  icon={<Sliders className="h-4 w-4 text-[#F5A524]" />}
                  onCommit={(val) => {
                    if (target) {
                      void setBrightnessWarmth(
                        target.displayId,
                        target.brightnessPercent,
                        target.warmthPercent,
                        val / 100,
                        target.blackLevelLut,
                      );
                    }
                  }}
                />
              )}

              {byCode(0x92)?.writeStatus === 'supported' ? (
                renderHardwareSlider(0x92, 'Black Level', 'Shadow tone floor', 'chalk')
              ) : (
                <OpticalScrubber
                  label="Black Level / Shadow Lift (GPU 256-LUT)"
                  caption="Live macOS shadow floor adjustment (monitor firmware omits VCP 0x92)"
                  value={target?.blackLevelLut ?? 0}
                  min={-25}
                  max={25}
                  unit="%"
                  accent="mint"
                  disabled={!target}
                  icon={<Sliders className="h-4 w-4 text-[#34D399]" />}
                  onCommit={(val) => {
                    if (target) {
                      void setBrightnessWarmth(
                        target.displayId,
                        target.brightnessPercent,
                        target.warmthPercent,
                        target.gammaLut,
                        val,
                      );
                    }
                  }}
                />
              )}

              {byCode(0x8a)?.writeStatus === 'supported' &&
                renderHardwareSlider(0x8a, 'Color Saturation', 'Chromatic saturation gain', 'mint')}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Color Presets, RGB Gain & RGB Offset */}
      {subTab === 'color' && (
        <div className="space-y-5">
          <section className="studio-surface p-5">
            {renderDiscreteGroup(
              0x14,
              'Hardware Color Temperature Preset',
              'Selects factory white-point slot in monitor firmware',
              <Palette className="h-4 w-4 text-[#F5A524]" />,
              [
                { code: 0x01, label: 'sRGB' },
                { code: 0x02, label: 'Native' },
                { code: 0x04, label: '5000K Warm' },
                { code: 0x05, label: '6500K Standard' },
                { code: 0x08, label: '9300K Cool' },
                { code: 0x0b, label: 'User 1' },
              ],
            )}
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="studio-surface space-y-3.5 p-5">
              <h2 className="text-sm font-semibold text-[#FAFAFA]">RGB White-Balance Gain</h2>
              {renderHardwareSlider(0x16, 'Red Gain', 'Red channel drive', 'amber')}
              {renderHardwareSlider(0x18, 'Green Gain', 'Green channel drive', 'mint')}
              {renderHardwareSlider(0x1a, 'Blue Gain', 'Blue channel drive', 'chalk')}
            </section>

            <section className="studio-surface space-y-3.5 p-5">
              <h2 className="text-sm font-semibold text-[#FAFAFA]">RGB Black-Level Offset</h2>
              {renderHardwareSlider(0x6c, 'Red Black Offset', 'Red shadow bias', 'amber')}
              {renderHardwareSlider(0x6e, 'Green Black Offset', 'Green shadow bias', 'mint')}
              {renderHardwareSlider(0x70, 'Blue Black Offset', 'Blue shadow bias', 'chalk')}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: Display Mode, Scaling, Power Mode, OSD Lock & Language */}
      {subTab === 'system' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="studio-surface p-5">
            {renderDiscreteGroup(
              0xdc,
              'Hardware Display / Picture Mode',
              'Monitor OSD picture profile slot (0xDC)',
              <Sliders className="h-4 w-4 text-[#F5A524]" />,
              [
                { code: 0x00, label: 'Standard' },
                { code: 0x01, label: 'Productivity' },
                { code: 0x03, label: 'Movie' },
                { code: 0x05, label: 'Gaming' },
                { code: 0x09, label: 'Reading / Eye-Care' },
                { code: 0x04, label: 'User' },
              ],
            )}
          </section>

          <section className="studio-surface p-5">
            {renderDiscreteGroup(
              0x86,
              'Aspect Ratio / Panel Scaling',
              'Hardware display scaling behavior (0x86)',
              <Cpu className="h-4 w-4 text-[#34D399]" />,
              [
                { code: 0x01, label: '1:1 Unscaled' },
                { code: 0x02, label: 'Aspect Fit' },
                { code: 0x05, label: 'Full Screen' },
              ],
            )}
          </section>

          <section className="studio-surface p-5">
            {renderDiscreteGroup(
              0xd6,
              'Power Mode (DPMS)',
              'Send hardware sleep / standby / power-on command (0xD6)',
              <Power className="h-4 w-4 text-[#FF453A]" />,
              [
                { code: 0x01, label: 'Power On' },
                { code: 0x02, label: 'Standby' },
                { code: 0x03, label: 'Suspend' },
                { code: 0x04, label: 'DPM Off' },
              ],
            )}
          </section>

          <section className="studio-surface space-y-4 p-5">
            {renderDiscreteGroup(
              0xca,
              'Physical OSD Button Lock',
              'Lock or unlock buttons on the back of the monitor (0xCA)',
              <Lock className="h-4 w-4 text-[#F5A524]" />,
              [
                { code: 0x02, label: 'OSD Unlocked' },
                { code: 0x01, label: 'OSD Locked' },
              ],
            )}
            {renderDiscreteGroup(
              0xcc,
              'Monitor OSD Language',
              'Hardware menu language (0xCC)',
              <Sliders className="h-4 w-4 text-[#FAFAFA]" />,
              [
                { code: 0x02, label: 'English' },
                { code: 0x0d, label: 'Chinese' },
                { code: 0x06, label: 'Japanese' },
                { code: 0x07, label: 'Korean' },
              ],
            )}
          </section>
        </div>
      )}

      {/* TAB 4: Full VCP Feature Explorer with Safety Validator */}
      {subTab === 'explorer' && (
        <section className="studio-surface space-y-4 p-5">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#34D399]/25 bg-[#0D0E12] px-3.5 py-2.5 text-xs text-[#8A8F98]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            <span>
              <strong className="text-[#FAFAFA]">Hardware Write Protection Active:</strong> Arbitrary unvalidated writes and vendor codes (0xE0–0xFF) are blocked in Rust. Confirmed writes verify via I²C readback.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8F98]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search VCP hex code (e.g. 0x62) or feature name..."
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] pl-9 pr-3 text-xs text-[#FAFAFA] outline-none focus:border-[#F5A524]"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatFilter(c.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                    catFilter === c.id
                      ? 'border-[#F5A524] bg-[#F5A524]/15 text-[#F5A524]'
                      : 'border-white/[0.08] bg-[#0B0C0F] text-[#8A8F98]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setWritableOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                  writableOnly
                    ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                    : 'border-white/[0.08] bg-[#0B0C0F] text-[#8A8F98]'
                }`}
              >
                Writable Only
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="max-h-[420px] overflow-auto rounded-xl border border-white/[0.08] bg-[#0B0C0F] xl:col-span-7">
              {filteredFeatures.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#8A8F98]">
                  Run CiNEXA Studio natively on macOS and click <strong className="text-[#FAFAFA]">Probe DDC/CI Bus</strong> to populate live VCP registers from your WD215I09.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-white/10 bg-[#121316] text-[10px] uppercase text-[#8A8F98]">
                    <tr>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Feature</th>
                      <th className="px-3 py-2 text-right">Cur</th>
                      <th className="px-3 py-2 text-right">Max</th>
                      <th className="px-3 py-2">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredFeatures.map((f) => (
                      <tr
                        key={f.code}
                        onClick={() => {
                          setSelectedCode(f.code);
                          setWriteDraft(f.currentValue !== null ? String(f.currentValue) : '');
                        }}
                        className={`cursor-pointer ${
                          activeFeature?.code === f.code ? 'bg-[#F5A524]/12' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="px-3 py-2 font-mono font-bold text-[#F5A524]">{f.hexCode}</td>
                        <td className="px-3 py-2 text-[#FAFAFA]">{f.name}</td>
                        <td className="px-3 py-2 text-right font-mono">{f.currentValue ?? '—'}</td>
                        <td className="px-3 py-2 text-right font-mono text-[#8A8F98]">{f.maxValue ?? '—'}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              f.writeStatus === 'supported'
                                ? 'bg-[#34D399]/15 text-[#34D399]'
                                : f.readStatus === 'supported'
                                  ? 'bg-[#F5A524]/15 text-[#F5A524]'
                                  : 'bg-white/[0.06] text-[#8A8F98]'
                            }`}
                          >
                            {f.writeStatus === 'supported'
                              ? 'R/W'
                              : f.readStatus === 'supported'
                                ? 'RO'
                                : 'Unavail'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 xl:col-span-5">
              {activeFeature ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                    <div>
                      <span className="font-mono font-bold text-[#F5A524]">
                        {activeFeature.hexCode}
                      </span>{' '}
                      <span className="font-semibold text-[#FAFAFA]">{activeFeature.name}</span>
                      <p className="mt-1 text-[#8A8F98]">{activeFeature.description}</p>
                    </div>
                    {target && (
                      <button
                        type="button"
                        onClick={() => void readVcp(target.displayId, activeFeature.code)}
                        className="rounded-lg border border-white/10 p-1.5 text-[#8A8F98] hover:text-[#F5A524]"
                        title="Re-read hardware register"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-mono">
                    <div className="rounded-lg bg-[#141519] p-2.5">
                      <div className="text-[10px] text-[#8A8F98]">CURRENT</div>
                      <div className="mt-0.5 text-sm font-bold text-[#FAFAFA]">
                        {activeFeature.currentValue ?? '—'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#141519] p-2.5">
                      <div className="text-[10px] text-[#8A8F98]">MAXIMUM</div>
                      <div className="mt-0.5 text-sm font-bold text-[#FAFAFA]">
                        {activeFeature.maxValue ?? '—'}
                      </div>
                    </div>
                  </div>

                  {activeFeature.writeStatus === 'supported' && target ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={activeFeature.minValue ?? 0}
                        max={activeFeature.maxValue ?? undefined}
                        value={writeDraft}
                        onChange={(e) => setWriteDraft(e.target.value)}
                        className="h-9 flex-1 rounded-xl border border-white/10 bg-[#141519] px-3 font-mono text-xs text-[#FAFAFA]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void writeVcp(target.displayId, activeFeature.code, Number(writeDraft))
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F5A524] px-3 text-xs font-bold text-[#09090B]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Write</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-white/[0.06] bg-[#141519] p-2.5 text-[11px] text-[#8A8F98]">
                      Write locked until verified hardware DDC/CI reply confirms range &amp; write support.
                    </div>
                  )}

                  {activeFeature.lastHardwareResponse && (
                    <div className="rounded-lg bg-[#141519] p-2.5 font-mono text-[11px] text-[#34D399]">
                      {activeFeature.lastHardwareResponse}
                    </div>
                  )}
                  {activeFeature.lastError && (
                    <div className="rounded-lg bg-[#FF453A]/10 p-2.5 text-[11px] text-[#FF453A]">
                      {activeFeature.lastError}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-full min-h-[200px] items-center justify-center text-xs text-[#8A8F98]">
                  Select a register from the VCP table to inspect hardware telemetry.
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
