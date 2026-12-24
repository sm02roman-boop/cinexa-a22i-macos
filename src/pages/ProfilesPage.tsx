import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Copy,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import type { DisplayProfile, ProfileApplyReport } from '@/types/display';

const BADGES = ['All', 'Desk', 'Coding', 'Gaming', 'Media', 'Reading', 'Night'] as const;

export const ProfilesPage: React.FC = () => {
  const {
    displays,
    selectedDisplay,
    profiles,
    saveProfile,
    restoreDefaultProfiles,
    deleteProfile,
    applyProfile,
  } = useDisplays();

  const target =
    (selectedDisplay && !selectedDisplay.isBuiltin ? selectedDisplay : null) ??
    displays.find((d) => !d.isBuiltin) ??
    selectedDisplay;

  const [filterBadge, setFilterBadge] = useState<string>('All');
  const [lastReport, setLastReport] = useState<ProfileApplyReport | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<DisplayProfile | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DisplayProfile | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [badge, setBadge] = useState('Desk');
  const [brightness, setBrightness] = useState(85);
  const [warmth, setWarmth] = useState(10);
  const [volume, setVolume] = useState<number>(50);
  const [setAsMain, setSetAsMain] = useState(true);

  const filtered = useMemo(() => {
    if (filterBadge === 'All') return profiles;
    return profiles.filter((p) => p.badge.toLowerCase() === filterBadge.toLowerCase());
  }, [profiles, filterBadge]);

  const openCreate = () => {
    setEditingProfile(null);
    setName('');
    setDescription('');
    setBadge('Desk');
    setBrightness(target?.brightnessPercent ?? 85);
    setWarmth(target?.warmthPercent ?? 10);
    setVolume(target?.volumePercent ?? 50);
    setSetAsMain(true);
    setModalOpen(true);
  };

  const openEdit = (p: DisplayProfile) => {
    setEditingProfile(p);
    setName(p.name);
    setDescription(p.description);
    setBadge(p.badge || 'Desk');
    setBrightness(p.brightnessPercent);
    setWarmth(p.warmthPercent);
    setVolume(p.volumePercent ?? target?.volumePercent ?? 50);
    setSetAsMain(p.setAsMain);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const baseVcp = editingProfile
      ? editingProfile.vcpSettings
      : (target?.vcpFeatures ?? [])
          .filter((f) => f.writeStatus === 'supported' && f.currentValue !== null)
          .map((f) => ({
            code: f.code,
            hexCode: f.hexCode,
            name: f.name,
            value: f.currentValue ?? 0,
          }));

    const syncedVcp = baseVcp.map((entry) => {
      if (entry.code === 0x10) return { ...entry, value: brightness };
      if (entry.code === 0x62) return { ...entry, value: volume };
      return entry;
    });

    const prof: DisplayProfile = {
      id: editingProfile?.id ?? '',
      name: name.trim(),
      description: description.trim(),
      badge,
      targetWidth: editingProfile?.targetWidth ?? target?.logicalWidth ?? 1920,
      targetHeight: editingProfile?.targetHeight ?? target?.logicalHeight ?? 1080,
      targetRefreshHz: editingProfile?.targetRefreshHz ?? target?.refreshRateHz ?? 100,
      preferHidpi: editingProfile?.preferHidpi ?? target?.isHidpi ?? false,
      brightnessPercent: brightness,
      warmthPercent: warmth,
      volumePercent: volume,
      setAsMain,
      vcpSettings: syncedVcp,
      updatedAt: new Date().toISOString(),
    };
    await saveProfile(prof);
    setModalOpen(false);
    setEditingProfile(null);
  };

  const handleDuplicate = async (p: DisplayProfile) => {
    await saveProfile({
      ...p,
      id: '',
      name: `${p.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    await deleteProfile(confirmDelete.id);
    setConfirmDelete(null);
  };

  const handleApply = async (profileId: string) => {
    if (!target) return;
    const report = await applyProfile(profileId, target.displayId);
    if (report) setLastReport(report);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">
            Profiles &amp; Presets
          </h1>
          <p className="mt-1 text-xs text-[#8A8F98]">
            One-click calibrated presets for Walton CiNEXA A22i (WD215I09) — applies Main Display, 100Hz, Hardware Brightness, Contrast, Sharpness, Color Temp, Speaker Volume &amp; Eye-Care LUT.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void restoreDefaultProfiles()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141519] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] hover:border-[#F5A524]/50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#F5A524]" />
            <span>Restore Presets</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-4 py-2 text-xs font-bold text-[#09090B] hover:bg-[#f7b548]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Snapshot Current</span>
          </button>
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex flex-wrap gap-1.5">
        {BADGES.map((b) => {
          const count =
            b === 'All'
              ? profiles.length
              : profiles.filter((p) => p.badge.toLowerCase() === b.toLowerCase()).length;
          return (
            <button
              key={b}
              type="button"
              onClick={() => setFilterBadge(b)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filterBadge === b
                  ? 'border-[#F5A524] bg-[#F5A524]/15 text-[#F5A524]'
                  : 'border-white/[0.08] bg-[#121316] text-[#8A8F98] hover:text-white'
              }`}
            >
              <span>{b}</span>
              <span className="font-mono text-[10px] opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Last Apply Hardware Report */}
      {lastReport && (
        <section className="studio-surface p-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
            <div>
              <div className="text-xs font-semibold text-[#FAFAFA]">
                Applied &quot;{lastReport.profileName}&quot;
              </div>
              <div className="text-[11px] text-[#8A8F98]">{lastReport.summary}</div>
            </div>
            <button
              type="button"
              onClick={() => setLastReport(null)}
              className="text-[#8A8F98] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {lastReport.steps.map((s, idx) => (
              <div
                key={`${s.label}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0C0F] px-3 py-1.5 text-[11px]"
              >
                <span className="flex items-center gap-1.5 text-[#FAFAFA]">
                  {s.applied ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-[#F5A524]" />
                  )}
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="truncate font-mono text-[10px] text-[#8A8F98]">{s.detail}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <section className="studio-surface p-10 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-[#8A8F98]/50" />
          <div className="mt-3 text-sm font-semibold text-[#FAFAFA]">No Profiles in This Filter</div>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#8A8F98]">
            Click Restore Presets to load all 6 calibrated Walton CiNEXA A22i profiles.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.id} className="studio-surface flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#FAFAFA]">{p.name}</h3>
                    <span className="mt-1 inline-block rounded-md bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-[#F5A524]">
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

                <p className="mt-2.5 text-xs leading-relaxed text-[#8A8F98]">
                  {p.description || 'Custom CiNEXA A22i macOS profile.'}
                </p>

                <div className="mt-3 rounded-xl border border-white/[0.06] bg-[#0B0C0F] p-3 font-mono text-[11px] text-[#8A8F98]">
                  <div className="text-[#FAFAFA]">
                    {p.targetWidth ?? 1920}×{p.targetHeight ?? 1080} @ {p.targetRefreshHz ?? 100}Hz
                  </div>
                  <div className="mt-1">
                    Bright {p.brightnessPercent}% · Warmth {p.warmthPercent}%
                    {p.volumePercent !== null ? ` · Vol ${p.volumePercent}%` : ''}
                  </div>
                  {p.vcpSettings && p.vcpSettings.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.vcpSettings.map((v) => (
                        <span
                          key={v.code}
                          className="rounded border border-white/[0.07] bg-[#141519] px-1.5 py-0.5 text-[9px] text-[#9BA4B5]"
                        >
                          {v.hexCode}:{v.value}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="rounded-lg p-1.5 text-[#8A8F98] hover:bg-white/[0.06] hover:text-[#F5A524]"
                    title="Edit or rename profile"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDuplicate(p)}
                    className="rounded-lg p-1.5 text-[#8A8F98] hover:bg-white/[0.06] hover:text-white"
                    title="Duplicate profile"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(p)}
                    className="rounded-lg p-1.5 text-[#8A8F98] hover:bg-[#FF453A]/15 hover:text-[#FF453A]"
                    title="Delete profile"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!target}
                  onClick={() => void handleApply(p.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-3.5 py-1.5 text-xs font-bold text-[#09090B] hover:bg-[#f7b548] disabled:opacity-40"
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
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141519] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
              <h3 className="text-sm font-semibold text-[#FAFAFA]">
                {editingProfile ? `Edit "${editingProfile.name}"` : 'Snapshot Current Profile'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingProfile(null);
                }}
                className="text-[#8A8F98] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block text-[#8A8F98]">Profile Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Late Night Design"
                  className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] px-3 text-[#FAFAFA] outline-none focus:border-[#F5A524]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[#8A8F98]">Category</label>
                  <select
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] px-3 text-[#FAFAFA]"
                  >
                    <option value="Desk">Desk</option>
                    <option value="Coding">Coding</option>
                    <option value="Gaming">Gaming</option>
                    <option value="Media">Media</option>
                    <option value="Reading">Reading</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <label className="flex items-end gap-2 pb-2 text-[#FAFAFA]">
                  <input
                    type="checkbox"
                    checked={setAsMain}
                    onChange={(e) => setSetAsMain(e.target.checked)}
                    className="accent-[#F5A524]"
                  />
                  <span>Promote to Main</span>
                </label>
              </div>

              <div>
                <label className="mb-1 block text-[#8A8F98]">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional note..."
                  className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] px-3 text-[#FAFAFA]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[#8A8F98]">Bright ({brightness}%)</label>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#F5A524]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#8A8F98]">Warmth ({warmth}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={warmth}
                    onChange={(e) => setWarmth(Number(e.target.value))}
                    className="w-full accent-[#F5A524]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#8A8F98]">Vol ({volume}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-full accent-[#F5A524]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingProfile(null);
                }}
                className="rounded-full border border-white/10 px-3.5 py-2 text-xs text-[#8A8F98] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#F5A524] px-4 py-2 text-xs font-bold text-[#09090B] hover:bg-[#f7b548]"
              >
                {editingProfile ? 'Update Profile' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Destructive Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#141519] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF453A]/15 text-[#FF453A]">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#FAFAFA]">Delete Profile?</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#8A8F98]">
                  Remove <span className="font-semibold text-[#FAFAFA]">&quot;{confirmDelete.name}&quot;</span>? You can always bring back built-in WD215I09 presets with Restore Presets.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-[#8A8F98] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="rounded-full bg-[#FF453A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#ff5f56]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
