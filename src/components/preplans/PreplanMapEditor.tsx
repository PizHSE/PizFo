import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Crosshair,
  MapPin,
  MousePointer2,
  Pentagon,
  Ruler,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  getTriggeredSurveyQuestions,
  isSurveyHazardMarkedOnMap,
  type PreplanSurveyQuestion,
} from '../../config/preplanSurvey';
import { generateId, savePreplan } from '../../db/database';
import { useAppContext } from '../../context/AppContext';
import {
  DISTRICT_DEFAULT_CENTER,
  formatDistanceImperial,
  haversineFeet,
} from '../../services/routingService';
import type {
  Hydrant,
  Nfpa291Color,
  PreplanMapPin,
  PreplanMapShape,
  PreplanMeasurement,
  PreplanPinType,
  TacticalPreplan,
} from '../../types/models';

export const PREPLAN_PIN_META: Record<
  PreplanPinType,
  { label: string; short: string; color: string }
> = {
  FDC: { label: 'FDC (Siamese)', short: 'FDC', color: '#DC2626' },
  HYDRANT: { label: 'Hydrant', short: 'HYD', color: '#0284C7' },
  CHEMICAL_STORAGE: { label: 'Chemical / HazMat', short: 'CHEM', color: '#B91C1C' },
  KNOX_BOX: { label: 'Knox Box', short: 'KNX', color: '#D97706' },
  RISER_ROOM: { label: 'Fire Pump / Riser', short: 'RSR', color: '#EA580C' },
  UTILITY_SHUTOFF: { label: 'Gas / Elec Shutoff', short: 'UTIL', color: '#CA8A04' },
  ROOF_ACCESS: { label: 'Roof / Ladder Access', short: 'ROOF', color: '#334E61' },
  STAGING: { label: 'Apparatus Staging', short: 'STG', color: '#059669' },
  COLLAPSE_ZONE: { label: 'Collapse Hazard', short: 'CLPS', color: '#991B1B' },
  SOLAR_BESS: { label: 'Solar PV / BESS', short: 'PV', color: '#CA8A04' },
  BASEMENT_ACCESS: { label: 'Basement Access', short: 'BSMT', color: '#7C3AED' },
  LIFE_SAFETY: { label: 'Life Safety / Refuge', short: 'LIFE', color: '#2563EB' },
};

const SHAPE_COLORS = [
  { label: 'Danger / Truss (Red)', hex: '#DC2626' },
  { label: 'HazMat / Caution (Amber)', hex: '#D97706' },
  { label: 'Water / Supply (Blue)', hex: '#0284C7' },
  { label: 'Staging / Rally (Emerald)', hex: '#059669' },
  { label: 'LZ / Special (Purple)', hex: '#7C3AED' },
];

const HYDRANT_HEX: Record<Nfpa291Color, string> = {
  BLUE: '#0284C7',
  GREEN: '#059669',
  ORANGE: '#D97706',
  RED: '#DC2626',
};

type MapTool = 'INSPECT' | 'PIN' | 'POLYGON' | 'CIRCLE' | 'MEASURE' | 'SET_CENTER';

function makePinIcon(color: string, short: string, border = '#FFFFFF'): L.DivIcon {
  return L.divIcon({
    className: 'pizfo-preplan-pin',
    html: `<div style="min-width:28px;height:24px;padding:0 5px;border-radius:6px;background:${color};color:#fff;border:2px solid ${border};box-shadow:0 2px 5px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-family:JetBrains Mono,monospace;font-size:9px;font-weight:800;white-space:nowrap;">${short}</div>`,
    iconSize: [30, 24],
    iconAnchor: [15, 12],
  });
}

function makeDistanceBadge(text: string): L.DivIcon {
  return L.divIcon({
    className: 'pizfo-dist-badge',
    html: `<div style="padding:2px 6px;border-radius:4px;background:#182633;color:#FBBF24;border:1.5px solid #F59E0B;box-shadow:0 2px 6px rgba(0,0,0,0.5);font-family:JetBrains Mono,monospace;font-size:10px;font-weight:800;white-space:nowrap;">${text}</div>`,
    iconSize: [80, 20],
    iconAnchor: [40, 10],
  });
}

function computePathFeet(points: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineFeet(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
  }
  return total;
}

interface PreplanMapEditorProps {
  preplan: TacticalPreplan;
  hydrants: Hydrant[];
  onClose?: () => void;
}

export function PreplanMapEditor({ preplan, hydrants, onClose }: PreplanMapEditorProps) {
  const { theme } = useAppContext();

  const [tool, setTool] = useState<MapTool>('INSPECT');
  const [mapStyle, setMapStyle] = useState<'SATELLITE' | 'STREET'>('SATELLITE');
  const [pinType, setPinType] = useState<PreplanPinType>('FDC');
  const [pinLabel, setPinLabel] = useState('');
  const [shapeColor, setShapeColor] = useState('#DC2626');
  const [shapeLabel, setShapeLabel] = useState('');
  const [circleRadiusFeet, setCircleRadiusFeet] = useState(100);
  const [measureLabel, setMeasureLabel] = useState('');
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.Layer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const pins = preplan.mapPins ?? [];
  const shapes = preplan.mapShapes ?? [];
  const measurements = preplan.mapMeasurements ?? [];

  const centerLat = preplan.lat ?? DISTRICT_DEFAULT_CENTER[0];
  const centerLng = preplan.lng ?? DISTRICT_DEFAULT_CENTER[1];

  // Init Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLng],
      zoom: 17,
      zoomControl: true,
    });
    layerGroupRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  // Recenter when switching preplan
  useEffect(() => {
    mapRef.current?.setView([centerLat, centerLng], 17, { animate: true });
    setDraftPoints([]);
  }, [preplan.id, centerLat, centerLng]);

  // Tile layer synced with Street vs Satellite Imagery
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);

    if (mapStyle === 'SATELLITE') {
      tileRef.current = L.layerGroup([
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 20, attribution: 'Tiles &copy; Esri World Imagery' }
        ),
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 20, opacity: 0.75 }
        ),
      ]).addTo(map);
    } else {
      const url =
        theme === 'dark'
          ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
          : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

      tileRef.current = L.tileLayer(url, {
        maxZoom: 20,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
    }
  }, [theme, mapStyle]);

  // Click handler for placing pins, drawing shapes, or measuring distances
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onMapClick = (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));

      if (tool === 'SET_CENTER') {
        void savePreplan({
          ...preplan,
          lat,
          lng,
        });
        setTool('INSPECT');
      } else if (tool === 'PIN') {
        const meta = PREPLAN_PIN_META[pinType];
        const nextPin: PreplanMapPin = {
          id: generateId('pp'),
          iconType: pinType,
          label: pinLabel.trim() || meta.label,
          lat,
          lng,
        };
        void savePreplan({
          ...preplan,
          mapPins: [...pins, nextPin],
        });
        setPinLabel('');
      } else if (tool === 'CIRCLE') {
        const nextShape: PreplanMapShape = {
          id: generateId('ps'),
          shapeType: 'CIRCLE',
          label: shapeLabel.trim() || `${circleRadiusFeet}ft Tactical Zone`,
          color: shapeColor,
          points: [[lat, lng]],
          radiusFeet: circleRadiusFeet,
        };
        void savePreplan({
          ...preplan,
          mapShapes: [...shapes, nextShape],
        });
        setShapeLabel('');
      } else if (tool === 'POLYGON' || tool === 'MEASURE') {
        setDraftPoints((prev) => [...prev, [lat, lng]]);
      }
    };

    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [tool, pinType, pinLabel, shapeColor, shapeLabel, circleRadiusFeet, preplan, pins, shapes]);

  // Render saved annotations + nearby NFPA 291 hydrants
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Department NFPA 291 Hydrants for easy distance snapping/reference
    for (const h of hydrants) {
      if (typeof h.lat !== 'number' || typeof h.lng !== 'number') continue;
      const fill = h.status === 'OUT_OF_SERVICE' ? '#475569' : HYDRANT_HEX[h.nfpa291Color];
      L.marker([h.lat, h.lng], {
        icon: makePinIcon(fill, h.hydrantNumber, '#E2E8F0'),
      })
        .bindPopup(
          `<strong>${h.hydrantNumber}</strong> (${h.nfpa291Color} • ${h.flowGpm} GPM)<br/>${h.location}`
        )
        .addTo(group);
    }

    // 2. Saved Area Shapes (Polygons & Circles)
    for (const s of shapes) {
      if (s.shapeType === 'CIRCLE' && s.points[0]) {
        const radiusMeters = (s.radiusFeet ?? 100) * 0.3048;
        L.circle(s.points[0], {
          radius: radiusMeters,
          color: s.color,
          fillColor: s.color,
          fillOpacity: 0.22,
          weight: 2.5,
        })
          .bindPopup(`<strong>${s.label}</strong><br/>Radius: ${s.radiusFeet ?? 100} ft`)
          .addTo(group);
      } else if (s.shapeType === 'POLYGON' && s.points.length >= 3) {
        L.polygon(s.points, {
          color: s.color,
          fillColor: s.color,
          fillOpacity: 0.24,
          weight: 2.5,
        })
          .bindPopup(`<strong>${s.label}</strong>${s.notes ? `<br/>${s.notes}` : ''}`)
          .addTo(group);
      }
    }

    // 3. Saved Distance Measurements (with midpoint feet + hose-length label)
    for (const m of measurements) {
      if (m.points.length < 2) continue;
      L.polyline(m.points, {
        color: '#F59E0B',
        weight: 3.5,
        dashArray: '6 6',
      })
        .bindPopup(
          `<strong>${m.label}</strong><br/>${formatDistanceImperial(m.distanceFeet)} (~${Math.ceil(
            m.distanceFeet / 50
          )} × 50ft hose lengths)`
        )
        .addTo(group);

      const midIdx = Math.floor(m.points.length / 2);
      const pA = m.points[Math.max(0, midIdx - 1)];
      const pB = m.points[midIdx];
      const midLat = (pA[0] + pB[0]) / 2;
      const midLng = (pA[1] + pB[1]) / 2;
      L.marker([midLat, midLng], {
        icon: makeDistanceBadge(`${formatDistanceImperial(m.distanceFeet)}`),
        interactive: false,
      }).addTo(group);
    }

    // 4. Saved Preplan Tactical Indicator Pins
    for (const p of pins) {
      const meta = PREPLAN_PIN_META[p.iconType];
      L.marker([p.lat, p.lng], {
        icon: makePinIcon(meta.color, meta.short, '#FEF08A'),
      })
        .bindPopup(`<strong>${p.label}</strong><br/><em>${meta.label}</em>${p.notes ? `<br/>${p.notes}` : ''}`)
        .addTo(group);
    }
  }, [hydrants, pins, shapes, measurements]);

  // Render live in-progress Polygon or Measurement preview
  useEffect(() => {
    const draftGroup = draftLayerRef.current;
    if (!draftGroup) return;
    draftGroup.clearLayers();
    if (draftPoints.length === 0) return;

    for (const pt of draftPoints) {
      L.circleMarker(pt, {
        radius: 5,
        color: '#FFFFFF',
        fillColor: tool === 'MEASURE' ? '#F59E0B' : shapeColor,
        fillOpacity: 1,
        weight: 2,
      }).addTo(draftGroup);
    }

    if (draftPoints.length >= 2) {
      if (tool === 'POLYGON' && draftPoints.length >= 3) {
        L.polygon(draftPoints, {
          color: shapeColor,
          fillColor: shapeColor,
          fillOpacity: 0.18,
          weight: 2,
          dashArray: '5 5',
        }).addTo(draftGroup);
      } else {
        L.polyline(draftPoints, {
          color: tool === 'MEASURE' ? '#F59E0B' : shapeColor,
          weight: 3,
          dashArray: '5 5',
        }).addTo(draftGroup);
      }
    }
  }, [draftPoints, tool, shapeColor]);

  const draftFeet = computePathFeet(draftPoints);

  const handleFinishPolygon = async () => {
    if (draftPoints.length < 3) return;
    const nextShape: PreplanMapShape = {
      id: generateId('ps'),
      shapeType: 'POLYGON',
      label: shapeLabel.trim() || 'Tactical Area Zone',
      color: shapeColor,
      points: draftPoints,
    };
    await savePreplan({
      ...preplan,
      mapShapes: [...shapes, nextShape],
    });
    setDraftPoints([]);
    setShapeLabel('');
  };

  const handleSaveMeasurement = async () => {
    if (draftPoints.length < 2) return;
    const nextMeasure: PreplanMeasurement = {
      id: generateId('pm'),
      label: measureLabel.trim() || `Hose Lay / Distance (${formatDistanceImperial(draftFeet)})`,
      points: draftPoints,
      distanceFeet: draftFeet,
    };
    await savePreplan({
      ...preplan,
      mapMeasurements: [...measurements, nextMeasure],
    });
    setDraftPoints([]);
    setMeasureLabel('');
  };

  const removePin = (id: string) =>
    void savePreplan({ ...preplan, mapPins: pins.filter((p) => p.id !== id) });
  const removeShape = (id: string) =>
    void savePreplan({ ...preplan, mapShapes: shapes.filter((s) => s.id !== id) });
  const removeMeasurement = (id: string) =>
    void savePreplan({ ...preplan, mapMeasurements: measurements.filter((m) => m.id !== id) });

  const triggeredQuestions = getTriggeredSurveyQuestions(preplan.surveyAnswers);
  const markedTriggeredCount = triggeredQuestions.filter((q) =>
    isSurveyHazardMarkedOnMap(q, preplan)
  ).length;

  const armHazardTool = (q: PreplanSurveyQuestion) => {
    setDraftPoints([]);
    if (q.mapAction.tool === 'PIN' && q.mapAction.pinType) {
      setTool('PIN');
      setPinType(q.mapAction.pinType);
      setPinLabel(q.mapAction.defaultLabel);
    } else if (q.mapAction.tool === 'POLYGON') {
      setTool('POLYGON');
      setShapeColor(q.mapAction.shapeColor ?? '#DC2626');
      setShapeLabel(q.mapAction.defaultLabel);
    } else if (q.mapAction.tool === 'CIRCLE') {
      setTool('CIRCLE');
      setShapeColor(q.mapAction.shapeColor ?? '#D97706');
      setCircleRadiusFeet(q.mapAction.circleRadiusFeet ?? 150);
      setShapeLabel(q.mapAction.defaultLabel);
    } else if (q.mapAction.tool === 'MEASURE') {
      setTool('MEASURE');
      setMeasureLabel(q.mapAction.defaultLabel);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border-2 border-[#334E61] bg-white p-4 shadow-md dark:border-[#4A7C9B] dark:bg-[#182633]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#263B4D]">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
            Interactive Preplan Tactical Map Studio
          </div>
          <h3 className="text-base font-black text-[#0F172A] dark:text-white">
            {preplan.occupancyName} — {preplan.address}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[4px] border border-[#B5C7D3] bg-[#F4F6F8] p-0.5 dark:border-[#334E61] dark:bg-[#121D27]">
            {(['SATELLITE', 'STREET'] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setMapStyle(style)}
                className={`rounded-[3px] px-2.5 py-1 text-[11px] font-bold transition ${
                  mapStyle === style
                    ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {style === 'SATELLITE' ? 'Satellite' : 'Street'}
              </button>
            ))}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-[#334E61] dark:text-slate-300 dark:hover:bg-[#121D27]"
            >
              Close Map
            </button>
          )}
        </div>
      </div>

      {/* Triggered Pre-Plan Hazards to Mark on Map */}
      {triggeredQuestions.length > 0 && (
        <div className="rounded-[4px] border border-amber-500/40 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-950/20">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 text-[#C81E1E] dark:text-amber-400" />
              <span>Triggered Hazards to Mark on Map</span>
              <span className="font-mono-tabular rounded-[3px] border border-amber-500/40 bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0F172A] dark:bg-[#121D27] dark:text-amber-300">
                {markedTriggeredCount} / {triggeredQuestions.length} Marked
              </span>
            </div>
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              Click any triggered hazard below to auto-arm its map markup tool
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {triggeredQuestions.map((q) => {
              const marked = isSurveyHazardMarkedOnMap(q, preplan);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => armHazardTool(q)}
                  className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-[11px] font-bold transition ${
                    marked
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : q.severity === 'CRITICAL'
                      ? 'border-rose-400 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/50 dark:bg-rose-500/15 dark:text-rose-200'
                      : 'border-amber-400 bg-white text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-[#121D27] dark:text-amber-200'
                  }`}
                  title={q.hazardTag}
                >
                  {marked ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                  )}
                  <span>{q.mapAction.actionLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mode Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'INSPECT', label: 'Pan / Inspect', icon: MousePointer2 },
            { id: 'PIN', label: 'Place Indicator Icon', icon: MapPin },
            { id: 'POLYGON', label: 'Draw Area Polygon', icon: Pentagon },
            { id: 'CIRCLE', label: 'Draw Circle Zone', icon: Circle },
            { id: 'MEASURE', label: 'Measure Distance', icon: Ruler },
            { id: 'SET_CENTER', label: 'Set Building Center', icon: Crosshair },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTool(t.id);
                setDraftPoints([]);
              }}
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-[#C81E1E] bg-[#C81E1E] text-white'
                  : 'border-[#B5C7D3] bg-[#F4F6F8] text-[#182633] hover:bg-white dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tool === 'SET_CENTER' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-sky-500/40 bg-sky-500/10 p-3 text-xs font-bold text-sky-900 dark:text-sky-200">
          <span>
            Pan/zoom the satellite map to the target occupancy, then click directly on the building roof to save its GPS center coordinates.
          </span>
          <span className="font-mono-tabular text-[11px]">
            Current: {centerLat.toFixed(5)}, {centerLng.toFixed(5)}
          </span>
        </div>
      )}

      {/* Tool-Specific Controls */}
      {tool === 'PIN' && (
        <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(PREPLAN_PIN_META) as PreplanPinType[]).map((k) => {
              const m = PREPLAN_PIN_META[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPinType(k)}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-bold transition ${
                    pinType === k
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                      : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                  {m.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder={`Optional custom label (default: ${PREPLAN_PIN_META[pinType].label})`}
              value={pinLabel}
              onChange={(e) => setPinLabel(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="font-bold text-amber-700 dark:text-amber-300">
              → Click anywhere on the map to place icon
            </span>
          </div>
        </div>
      )}

      {(tool === 'POLYGON' || tool === 'CIRCLE') && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
          <input
            type="text"
            placeholder={
              tool === 'POLYGON'
                ? 'Area label (e.g., Bowstring Truss Roof, Staging Pad)'
                : 'Circle zone label (e.g., Propane 150ft Isolation)'
            }
            value={shapeLabel}
            onChange={(e) => setShapeLabel(e.target.value)}
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            value={shapeColor}
            onChange={(e) => setShapeColor(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
          >
            {SHAPE_COLORS.map((c) => (
              <option key={c.hex} value={c.hex}>
                {c.label}
              </option>
            ))}
          </select>
          {tool === 'CIRCLE' ? (
            <div className="flex items-center gap-1.5">
              <label className="font-bold text-slate-600 dark:text-slate-300">Radius (ft):</label>
              <input
                type="number"
                min={25}
                max={2000}
                step={25}
                value={circleRadiusFeet}
                onChange={(e) => setCircleRadiusFeet(Math.max(25, Number(e.target.value)))}
                className="font-mono-tabular w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
              />
              <span className="font-bold text-amber-700 dark:text-amber-300">→ Click center on map</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="font-mono-tabular font-bold text-slate-600 dark:text-slate-300">
                {draftPoints.length} pts
              </span>
              <button
                type="button"
                disabled={draftPoints.length === 0}
                onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
              <button
                type="button"
                disabled={draftPoints.length < 3}
                onClick={() => void handleFinishPolygon()}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" /> Finish Area
              </button>
            </div>
          )}
        </div>
      )}

      {tool === 'MEASURE' && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
          <input
            type="text"
            placeholder="Distance label (e.g., HYD-104 to Alpha FDC)"
            value={measureLabel}
            onChange={(e) => setMeasureLabel(e.target.value)}
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <span className="font-mono-tabular rounded-lg bg-[#182633] px-2.5 py-1.5 font-extrabold text-amber-400">
            {draftPoints.length >= 2
              ? `${formatDistanceImperial(draftFeet)} (~${Math.ceil(draftFeet / 50)} × 50' hose)`
              : 'Click 2+ points on map (e.g. Hydrant → Structure)'}
          </span>
          <button
            type="button"
            disabled={draftPoints.length === 0}
            onClick={() => setDraftPoints([])}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
          <button
            type="button"
            disabled={draftPoints.length < 2}
            onClick={() => void handleSaveMeasurement()}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" /> Save Distance
          </button>
        </div>
      )}

      {/* Map Canvas */}
      <div className="overflow-hidden rounded-xl border border-[#C6D4DE] bg-slate-900 dark:border-[#263B4D]">
        <div ref={mapContainerRef} className="h-[420px] w-full z-10" />
      </div>

      {/* Saved Annotations Summary Strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Pins */}
        <div className="rounded-xl border border-slate-200 bg-[#F4F6F8] p-3 text-xs dark:border-[#263B4D] dark:bg-[#121D27]">
          <div className="mb-1.5 font-extrabold uppercase tracking-wider text-slate-500">
            Indicator Icons ({pins.length})
          </div>
          <div className="max-h-28 space-y-1 overflow-y-auto">
            {pins.length === 0 ? (
              <p className="text-slate-400">No icons placed yet.</p>
            ) : (
              pins.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    <span
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: PREPLAN_PIN_META[p.iconType].color }}
                    />
                    {p.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => removePin(p.id)}
                    className="text-slate-400 hover:text-rose-500"
                    title="Delete pin"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Shapes */}
        <div className="rounded-xl border border-slate-200 bg-[#F4F6F8] p-3 text-xs dark:border-[#263B4D] dark:bg-[#121D27]">
          <div className="mb-1.5 font-extrabold uppercase tracking-wider text-slate-500">
            Area Shapes ({shapes.length})
          </div>
          <div className="max-h-28 space-y-1 overflow-y-auto">
            {shapes.length === 0 ? (
              <p className="text-slate-400">No area shapes drawn yet.</p>
            ) : (
              shapes.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    <span
                      className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                    {s.shapeType === 'CIRCLE' && s.radiusFeet ? ` (${s.radiusFeet}ft)` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeShape(s.id)}
                    className="text-slate-400 hover:text-rose-500"
                    title="Delete shape"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Measurements */}
        <div className="rounded-xl border border-slate-200 bg-[#F4F6F8] p-3 text-xs dark:border-[#263B4D] dark:bg-[#121D27]">
          <div className="mb-1.5 font-extrabold uppercase tracking-wider text-slate-500">
            Saved Distances ({measurements.length})
          </div>
          <div className="max-h-28 space-y-1 overflow-y-auto">
            {measurements.length === 0 ? (
              <p className="text-slate-400">No distance lines saved yet.</p>
            ) : (
              measurements.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {m.label}:{' '}
                    <strong className="font-mono-tabular text-amber-700 dark:text-amber-400">
                      {formatDistanceImperial(m.distanceFeet)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeMeasurement(m.id)}
                    className="text-slate-400 hover:text-rose-500"
                    title="Delete distance"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
