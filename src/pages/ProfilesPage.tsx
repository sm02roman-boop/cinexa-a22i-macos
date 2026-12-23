import React, { useState } from 'react';
import { Bookmark, Play, Plus, Star, Trash2, X } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import type { DisplayProfile } from '@/types/display';

export const ProfilesPage: React.FC = () => {
  const { selectedDisplay, profiles, saveProfile, deleteProfile, applyProfile } = useDisplays();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [badge, setBadge] = useState('Desk');
  const [brightness, setBrightness] = useState(90);
  const [warmth, setWarmth] = useState(10);
  const [setAsMain, setSetAsMain] = useState(true);

  const openCreate = () => {
    setName('');
    setDescription('');
    setBadge('Desk');
    setBrightness(selectedDisplay?.brightnessPercent ?? 90);
    setWarmth(selectedDisplay?.warmthPercent ?? 10);
    setSetAsMain(true);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const prof: DisplayProfile = {
      id: '',
      name: name.trim(),
      description: description.trim(),
      badge,
      targetWidth: selectedDisplay?.logicalWidth ?? 1920,
      targetHeight: selectedDisplay?.logicalHeight ?? 1080,
      targetRefreshHz: selectedDisplay?.refreshRateHz ?? 100,
      preferHidpi: selectedDisplay?.isHidpi ?? false,
      brightnessPercent: brightness,
      warmthPercent: warmth,
      volumePercent: selectedDisplay?.volumePercent ?? null,
      setAsMain,
      vcpSettings: (selectedDisplay?.vcpFeatures ?? [])
        .filter((f) => f.writeStatus === 'supported' && f.currentValue !== null)
        .map((f) => ({
          code: f.code,
          hexCode: f.hexCode,
          name: f.name,
          value: f.currentValue ?? 0,
        })),
      updatedAt: new Date().toISOString(),
    };
    await saveProfile(prof);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">Profiles</h1>
          <p className="mt-1 text-xs text-[#8E98AA]">
            Save resolution, refresh rate, Eye-Care warmth, luminance, and Main Display preferences for one-click recall.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-4 py-2 text-xs font-bold text-[#09090B] hover:bg-[#f7b548]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Profile</span>
        </button>
      </div>

      {profiles.length === 0 ? (
        <section className="studio-surface p-10 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-[#8E98AA]/50" />
          <div className="mt-3 text-sm font-semibold text-[#F5F7FA]">No Display Profiles Yet</div>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#8E98AA]">
            Create profiles like &quot;Desk 100Hz Main&quot; or &quot;Night Coding&quot; to apply your CiNEXA A22i workspace setup in a single click.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {profiles.map((p) => (
            <div key={p.id} className="studio-surface flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5F7FA]">{p.name}</h3>
                    <span className="mt-1 inline-block rounded-md bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-[#9BA4B5]">
                      {p.badge}
                    </span>
                  </div>
                  {p.setAsMain && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#34D399]/15 px-2 py-0.5 text-[10px] font-semibold text-[#34D399]">
                      <Star className="h-2.5 w-2.5 fill-[#34D399]" />
                      Main
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-xs text-[#8E98AA]">
                  {p.description || 'Custom CiNEXA A22i macOS profile.'}
                </p>
                <div className="mt-3 rounded-xl bg-[#0C0E13]/85 p-3 font-mono text-[11px] text-[#9BA4B5]">
                  <div>
                    {p.targetWidth ?? 1920}×{p.targetHeight ?? 1080} @ {p.targetRefreshHz ?? 100}Hz
                  </div>
                  <div className="mt-1">
                    Brightness {p.brightnessPercent}% · Warmth {p.warmthPercent}%
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
                <button
                  type="button"
                  onClick={() => void deleteProfile(p.id)}
                  className="rounded-lg p-1.5 text-[#8E98AA] hover:bg-[#FF453A]/15 hover:text-[#FF453A]"
                  title="Delete profile"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!selectedDisplay}
                  onClick={() => {
                    if (selectedDisplay) void applyProfile(p.id, selectedDisplay.displayId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-3 py-1.5 text-xs font-bold text-[#09090B] hover:bg-[#f7b548] disabled:opacity-40"
                >
                  <Play className="h-3 w-3" />
                  <span>Apply</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#161A23] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
              <h3 className="text-sm font-semibold text-[#F5F7FA]">New Display Profile</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#8E98AA] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block text-[#9BA4B5]">Profile Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. CiNEXA Desk 100Hz"
                  className="h-9 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-[#F5F7FA] outline-none focus:border-[#0A84FF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[#9BA4B5]">Tag</label>
                  <select
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    className="h-9 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-[#F5F7FA]"
                  >
                    <option value="Desk">Desk</option>
                    <option value="Coding">Coding</option>
                    <option value="Night">Night</option>
                    <option value="Media">Media</option>
                  </select>
                </div>
                <label className="flex items-end gap-2 pb-2 text-[#F5F7FA]">
                  <input
                    type="checkbox"
                    checked={setAsMain}
                    onChange={(e) => setSetAsMain(e.target.checked)}
                    className="accent-[#0A84FF]"
                  />
                  <span>Promote to Main</span>
                </label>
              </div>

              <div>
                <label className="mb-1 block text-[#9BA4B5]">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional note..."
                  className="h-9 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-[#F5F7FA]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[#9BA4B5]">Brightness ({brightness}%)</label>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#0A84FF]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#9BA4B5]">Warmth ({warmth}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={warmth}
                    onChange={(e) => setWarmth(Number(e.target.value))}
                    className="w-full accent-[#FF9F0A]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-white/10 px-3.5 py-2 text-xs text-[#9BA4B5] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0A84FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2a96ff]"
              >
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
