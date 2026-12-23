import React, { useEffect, useState } from 'react';

interface PillSliderProps {
  label: string;
  subtitle?: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  accentColor?: string;
  icon: React.ReactNode;
  disabled?: boolean;
  onCommit: (next: number) => void;
}

export const PillSlider: React.FC<PillSliderProps> = ({
  label,
  subtitle,
  value,
  min,
  max,
  unit = '%',
  accentColor = '#0A84FF',
  icon,
  disabled = false,
  onCommit,
}) => {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const pct = Math.min(100, Math.max(0, ((draft - min) / (max - min)) * 100));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[#9BA4B5]">{icon}</span>
          <div>
            <div className="text-[13px] font-medium text-[#F5F7FA]">{label}</div>
            {subtitle && <div className="text-[11px] text-[#8E98AA]">{subtitle}</div>}
          </div>
        </div>
        <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#F5F7FA]">
          {draft}
          {unit}
        </span>
      </div>

      <div className="relative flex items-center">
        <input
          type="range"
          min={min}
          max={max}
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(Number(e.target.value))}
          onMouseUp={() => onCommit(draft)}
          onKeyUp={() => onCommit(draft)}
          onTouchEnd={() => onCommit(draft)}
          className="cc-pill-slider"
          style={{
            background: `linear-gradient(to right, ${accentColor} 0%, ${accentColor} ${pct}%, rgba(255,255,255,0.08) ${pct}%, rgba(255,255,255,0.08) 100%)`,
          }}
        />
      </div>
    </div>
  );
};
