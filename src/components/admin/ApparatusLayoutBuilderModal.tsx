import { useState } from 'react';
import { LayoutGrid, Plus, RotateCcw, Save, ShieldCheck, Trash2, X } from 'lucide-react';
import { generateId, saveApparatus } from '../../db/database';
import { ApparatusDiagramSvg } from '../apparatus/ApparatusDiagramSvg';
import {
  DEFAULT_LAYOUTS_BY_TYPE,
  getEffectiveApparatusZones,
} from '../apparatus/apparatusLayouts';
import type {
  Apparatus,
  ApparatusType,
  AssignedScbaPak,
  CustomCompartmentZone,
} from '../../types/models';

interface ApparatusLayoutBuilderModalProps {
  rig: Apparatus;
  onClose: () => void;
}

export function ApparatusLayoutBuilderModal({ rig, onClose }: ApparatusLayoutBuilderModalProps) {
  const [tab, setTab] = useState<'LAYOUT' | 'SCBA'>('LAYOUT');
  const [zones, setZones] = useState<CustomCompartmentZone[]>(() =>
    getEffectiveApparatusZones(rig).map((z) => ({ ...z }))
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string>(zones[0]?.id ?? '');
  const [scbaPaks, setScbaPaks] = useState<AssignedScbaPak[]>(() =>
    (rig.assignedScbaPaks ?? []).map((p) => ({ ...p }))
  );
  const [saving, setSaving] = useState(false);

  const selectedZone = zones.find((z) => z.id === selectedZoneId) ?? zones[0] ?? null;

  const updateZone = (id: string, patch: Partial<CustomCompartmentZone>) => {
    setZones((prev) => prev.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  };

  const addCustomZone = () => {
    const next: CustomCompartmentZone = {
      id: generateId('zone'),
      label: `Custom Compartment ${zones.length + 1}`,
      short: `COMP ${zones.length + 1}`,
      x: 200,
      y: 80,
      width: 90,
      height: 44,
      stagingGuide: 'Specify proper staging placement for tools in this compartment.',
    };
    setZones((prev) => [...prev, next]);
    setSelectedZoneId(next.id);
  };

  const removeZone = (id: string) => {
    const remaining = zones.filter((z) => z.id !== id);
    setZones(remaining);
    setSelectedZoneId(remaining[0]?.id ?? '');
  };

  const loadTemplate = (type: ApparatusType) => {
    const tpl = (DEFAULT_LAYOUTS_BY_TYPE[type] ?? DEFAULT_LAYOUTS_BY_TYPE.ENGINE).map((z) => ({
      ...z,
    }));
    setZones(tpl);
    setSelectedZoneId(tpl[0]?.id ?? '');
  };

  const addScbaPak = () => {
    setScbaPaks((prev) => [
      ...prev,
      {
        id: generateId('sp'),
        pakNumber: `PAK-${100 + prev.length + 1}`,
        seatPosition: `Seat / Bracket ${prev.length + 1}`,
        cylinderSerial: '',
      },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveApparatus({
        ...rig,
        customLayoutZones: zones,
        assignedScbaPaks: scbaPaks,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Apparatus Layout Builder & SCBA PAK Assignment"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-[#334E61] dark:bg-[#182633]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#263B4D]">
          <div>
            <h3 className="text-base font-black text-[#0F172A] dark:text-white">
              {rig.unitDesignator} ({rig.type}) — Layout Builder &amp; SCBA PAKs
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize interactive compartment zones and assign default SCBA PAK #s for Texas/TCFP inspections.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-2 border-b border-slate-200 bg-[#F4F6F8] px-5 py-2.5 dark:border-[#263B4D] dark:bg-[#121D27]">
          <button
            type="button"
            onClick={() => setTab('LAYOUT')}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-bold ${
              tab === 'LAYOUT'
                ? 'bg-[#C81E1E] text-white'
                : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-[#182633]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Compartment Layout Builder ({zones.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('SCBA')}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-bold ${
              tab === 'SCBA'
                ? 'bg-[#C81E1E] text-white'
                : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-[#182633]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Assigned SCBA PAK #s ({scbaPaks.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'LAYOUT' ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Live SVG Preview */}
              <div className="space-y-3 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase text-slate-500">
                    Live SVG Schematic Preview
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(['ENGINE', 'LADDER', 'RESCUE', 'BRUSH'] as const).map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => loadTemplate(tpl)}
                        className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:border-amber-500 dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-200"
                      >
                        Load {tpl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-[#0F172A] p-4 dark:border-[#263B4D]">
                  <ApparatusDiagramSvg
                    apparatusType={rig.type}
                    zones={zones}
                    selectedZoneId={selectedZoneId}
                    onSelectZone={setSelectedZoneId}
                  />
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={addCustomZone}
                      className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Compartment
                    </button>
                    <button
                      type="button"
                      onClick={() => loadTemplate(rig.type)}
                      className="inline-flex items-center gap-1 rounded border border-slate-600 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset Default
                    </button>
                  </div>
                </div>
              </div>

              {/* Zone Property Editor */}
              <div className="space-y-3 lg:col-span-6">
                {selectedZone ? (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F4F6F8] p-4 dark:border-[#263B4D] dark:bg-[#121D27]">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                        Editing Zone: {selectedZone.short}
                      </h4>
                      <button
                        type="button"
                        onClick={() => removeZone(selectedZone.id)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Zone
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                          Short Badge (On SVG)
                        </label>
                        <input
                          type="text"
                          value={selectedZone.short}
                          onChange={(e) => updateZone(selectedZone.id, { short: e.target.value })}
                          className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                          Full Compartment Label
                        </label>
                        <input
                          type="text"
                          value={selectedZone.label}
                          onChange={(e) => updateZone(selectedZone.id, { label: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">
                          X Pos ({selectedZone.x})
                        </label>
                        <input
                          type="range"
                          min={16}
                          max={400}
                          value={selectedZone.x}
                          onChange={(e) => updateZone(selectedZone.id, { x: Number(e.target.value) })}
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">
                          Y Pos ({selectedZone.y})
                        </label>
                        <input
                          type="range"
                          min={38}
                          max={160}
                          value={selectedZone.y}
                          onChange={(e) => updateZone(selectedZone.id, { y: Number(e.target.value) })}
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">
                          Width ({selectedZone.width})
                        </label>
                        <input
                          type="range"
                          min={40}
                          max={260}
                          value={selectedZone.width}
                          onChange={(e) => updateZone(selectedZone.id, { width: Number(e.target.value) })}
                          className="w-full accent-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">
                          Height ({selectedZone.height})
                        </label>
                        <input
                          type="range"
                          min={28}
                          max={140}
                          value={selectedZone.height}
                          onChange={(e) => updateZone(selectedZone.id, { height: Number(e.target.value) })}
                          className="w-full accent-sky-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                        Staging Reference Guide
                      </label>
                      <textarea
                        rows={3}
                        value={selectedZone.stagingGuide}
                        onChange={(e) =>
                          updateZone(selectedZone.id, { stagingGuide: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Click a zone on the schematic to edit it.</p>
                )}
              </div>
            </div>
          ) : (
            /* SCBA PAK Assignment Tab */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Assign default <strong>SCBA PAK #s</strong> mounted on <strong>{rig.unitDesignator}</strong>. During daily checks, firefighters see these defaults and can manually override any PAK # if a spare pack is rotated in (Texas / TCFP individual notation).
                </p>
                <button
                  type="button"
                  onClick={addScbaPak}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Add SCBA PAK
                </button>
              </div>

              <div className="space-y-2">
                {scbaPaks.map((pak, idx) => (
                  <div
                    key={pak.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-[#F4F6F8] p-3 sm:grid-cols-12 dark:border-[#263B4D] dark:bg-[#121D27]"
                  >
                    <div className="sm:col-span-3">
                      <label className="mb-0.5 block text-[10px] font-bold uppercase text-slate-500">
                        Default PAK #
                      </label>
                      <input
                        type="text"
                        value={pak.pakNumber}
                        onChange={(e) =>
                          setScbaPaks((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, pakNumber: e.target.value } : p))
                          )
                        }
                        className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-0.5 block text-[10px] font-bold uppercase text-slate-500">
                        Seat / Mounting Position
                      </label>
                      <input
                        type="text"
                        value={pak.seatPosition}
                        onChange={(e) =>
                          setScbaPaks((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, seatPosition: e.target.value } : p
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-0.5 block text-[10px] font-bold uppercase text-slate-500">
                        Cylinder Serial
                      </label>
                      <input
                        type="text"
                        value={pak.cylinderSerial ?? ''}
                        onChange={(e) =>
                          setScbaPaks((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, cylinderSerial: e.target.value } : p
                            )
                          )
                        }
                        className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => setScbaPaks((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-[#263B4D]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Layout & SCBA PAKs'}
          </button>
        </div>
      </div>
    </div>
  );
}
