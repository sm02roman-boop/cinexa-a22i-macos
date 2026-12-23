import React from 'react';
import { RotateCcw } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { AppleToggle } from '@/components/AppleToggle';

export const SettingsPage: React.FC = () => {
  const { preferences, savePreferences, resetPreferences } = useDisplays();

  const patch = (p: Partial<typeof preferences>) => {
    void savePreferences({ ...preferences, ...p });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">Settings</h1>
        <p className="mt-1 text-xs text-[#8E98AA]">
          Configure macOS Login Item integration, menu bar persistence, and USB-C hub polling frequency.
        </p>
      </div>

      <section className="studio-surface divide-y divide-white/[0.07] p-5">
        <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
          <div>
            <div className="text-sm font-medium text-[#F5F7FA]">Launch at macOS Login</div>
            <div className="text-xs text-[#8E98AA]">
              Installs a user LaunchAgent (~/Library/LaunchAgents/com.cinexa.studio.plist) so Auto Main Display is always ready.
            </div>
          </div>
          <AppleToggle
            checked={preferences.launchAtLogin}
            onChange={(v) => patch({ launchAtLogin: v })}
            label="Launch at macOS Login"
          />
        </div>

        <div className="flex items-center justify-between gap-4 py-3">
          <div>
            <div className="text-sm font-medium text-[#F5F7FA]">Keep Running in Menu Bar</div>
            <div className="text-xs text-[#8E98AA]">
              Closing the window hides CiNEXA Studio to the macOS menu bar while keeping USB Hub hot-plug watching active.
            </div>
          </div>
          <AppleToggle
            checked={preferences.keepInMenuBar}
            onChange={(v) => patch({ keepInMenuBar: v })}
            label="Keep Running in Menu Bar"
          />
        </div>

        <div className="flex items-center justify-between gap-4 py-3">
          <div>
            <div className="text-sm font-medium text-[#F5F7FA]">USB Hub Hot-Plug Poll Interval</div>
            <div className="text-xs text-[#8E98AA]">
              How frequently CoreGraphics checks for newly connected external monitors.
            </div>
          </div>
          <select
            value={preferences.pollIntervalMs}
            onChange={(e) => patch({ pollIntervalMs: Number(e.target.value) })}
            className="h-9 rounded-xl border border-white/10 bg-[#0C0E13] px-3 font-mono text-xs text-[#F5F7FA]"
          >
            <option value={800}>800 ms (Fast)</option>
            <option value={1200}>1200 ms (Recommended)</option>
            <option value={2500}>2500 ms (Low Power)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 pt-4">
          <div>
            <div className="text-sm font-medium text-[#F5F7FA]">Reset Application Preferences</div>
            <div className="text-xs text-[#8E98AA]">
              Resets local CiNEXA Studio preferences without modifying your macOS display profiles.
            </div>
          </div>
          <button
            type="button"
            onClick={() => void resetPreferences()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF453A]/35 bg-[#FF453A]/10 px-3.5 py-2 text-xs font-semibold text-[#FF453A] hover:bg-[#FF453A]/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Preferences</span>
          </button>
        </div>
      </section>
    </div>
  );
};
