import React from 'react';
import { Download, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';

export const DiagnosticsPage: React.FC = () => {
  const {
    displays,
    eventLogs,
    lastDdcProbe,
    refreshDisplays,
    runDdcProbe,
    clearLogs,
    exportDiagnostics,
  } = useDisplays();

  const handleExport = async () => {
    const snap = await exportDiagnostics();
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cinexa-studio-diagnostics-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">Diagnostics</h1>
          <p className="mt-1 text-xs text-[#8E98AA]">
            CoreGraphics display identifiers, EDID vendor/model codes, USB-C hub event timeline, and JSON export.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshDisplays()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141519] px-3 py-2 text-xs font-medium text-[#FAFAFA]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#F5A524]" />
            <span>Rescan</span>
          </button>
          <button
            type="button"
            onClick={() => void runDdcProbe()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/35 bg-[#34D399]/12 px-3 py-2 text-xs font-semibold text-[#34D399]"
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>Probe DDC/CI Bus</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-3.5 py-2 text-xs font-bold text-[#09090B] hover:bg-[#f7b548]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      <section className="studio-surface p-5">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Active CoreGraphics Display Table</h2>
        {lastDdcProbe && (
          <div
            className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              lastDdcProbe.ddcResponsive
                ? 'border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]'
                : 'border-[#F5A524]/35 bg-[#F5A524]/10 text-[#F5A524]'
            }`}
          >
            <div className="font-semibold">{lastDdcProbe.summary}</div>
            <div className="mt-1 font-mono text-[11px] opacity-85">
              Transport: {lastDdcProbe.transport} · Latency: {lastDdcProbe.latencyMs}ms · Readable: {lastDdcProbe.readableFeatures} · Writable: {lastDdcProbe.writableFeatures}
            </div>
          </div>
        )}
        {displays.length === 0 ? (
          <p className="mt-3 text-xs text-[#8E98AA]">
            No native macOS CoreGraphics handles attached in this environment.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase text-[#8E98AA]">
                <tr>
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Vendor / Model</th>
                  <th className="py-2 pr-3">Origin</th>
                  <th className="py-2 pr-3">Resolution</th>
                  <th className="py-2 pr-3">Size</th>
                  <th className="py-2">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono">
                {displays.map((d) => (
                  <tr key={d.displayId}>
                    <td className="py-2.5 pr-3 text-[#0A84FF]">{d.displayId}</td>
                    <td className="py-2.5 pr-3 font-sans font-medium text-[#F5F7FA]">{d.name}</td>
                    <td className="py-2.5 pr-3 text-[#9BA4B5]">
                      {d.vendorId} / {d.modelId}
                    </td>
                    <td className="py-2.5 pr-3 text-[#9BA4B5]">
                      ({d.boundsX}, {d.boundsY})
                    </td>
                    <td className="py-2.5 pr-3">
                      {d.logicalWidth}×{d.logicalHeight} @ {d.refreshRateHz}Hz
                    </td>
                    <td className="py-2.5 pr-3 text-[#9BA4B5]">{d.diagonalInches}&quot;</td>
                    <td className="py-2.5 font-sans">
                      {d.isMain ? (
                        <span className="text-[#30D158]">Main</span>
                      ) : (
                        <span className="text-[#8E98AA]">Secondary</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="studio-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F5F7FA]">
            Event Audit Log ({eventLogs.length})
          </h2>
          {eventLogs.length > 0 && (
            <button
              type="button"
              onClick={() => void clearLogs()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-[#9BA4B5] hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
          {eventLogs.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl border border-white/[0.07] bg-[#0C0E13]/85 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#F5F7FA]">{ev.summary}</span>
                <span className="font-mono text-[10px] text-[#8E98AA]">
                  {new Date(ev.timestamp).toLocaleString()}
                </span>
              </div>
              {ev.detail && <div className="mt-1 font-mono text-[11px] text-[#8E98AA]">{ev.detail}</div>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
