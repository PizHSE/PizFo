import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Compass,
  Droplets,
  ExternalLink,
  FilePlus2,
  FileText,
  Flame,
  KeyRound,
  LocateFixed,
  MapPinPlus,
  Navigation,
  Radio,
  ShieldCheck,
  Siren,
  Upload,
  Zap,
} from 'lucide-react';
import {
  bulkImportTacticalMarkers,
  db,
  generateId,
  saveActiveDispatch,
  saveIncident,
  saveTacticalMarker,
} from '../db/database';
import { useAppContext } from '../context/AppContext';
import { CadImportModal } from '../components/modals/CadImportModal';
import { PREPLAN_PIN_META } from '../components/preplans/PreplanMapEditor';
import { dispatchNotification } from '../services/notificationService';
import type { ParsedCadPayload } from '../services/cadParser';
import {
  computeNavigationRoute,
  DISTRICT_DEFAULT_CENTER,
  findClosestStation,
  findNearestHydrants,
  formatDistanceImperial,
  geocodeAddressOnline,
  matchPreplanForDispatch,
  type ComputedRoute,
} from '../services/routingService';
import type {
  ActiveDispatch,
  Nfpa291Color,
  TacticalMarker,
  TacticalMarkerType,
} from '../types/models';

const MARKER_META: Record<TacticalMarkerType, { label: string; short: string; color: string }> = {
  FDC: { label: 'Fire Dept Connection (FDC)', short: 'FDC', color: '#DC2626' },
  KNOX_BOX: { label: 'Knox Box / Key Vault', short: 'KNX', color: '#D97706' },
  DRY_HYDRANT: { label: 'Dry Hydrant', short: 'DRY', color: '#0284C7' },
  DRAFTING_SITE: { label: 'Drafting / Static Water', short: 'DRF', color: '#0369A1' },
  HAZMAT_STORAGE: { label: 'Tier II HazMat Storage', short: 'HZ', color: '#B91C1C' },
  LANDING_ZONE: { label: 'Helicopter LZ', short: 'LZ', color: '#7C3AED' },
  ACCESS_GATE: { label: 'Locked Access Gate', short: 'GAT', color: '#475569' },
};

const HYDRANT_HEX: Record<Nfpa291Color, string> = {
  BLUE: '#0284C7',
  GREEN: '#059669',
  ORANGE: '#D97706',
  RED: '#DC2626',
};

function makeBadgeIcon(bg: string, text: string, ring = '#FFFFFF', pulse = false): L.DivIcon {
  return L.divIcon({
    className: 'pizfo-map-marker',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
      ${
        pulse
          ? `<span style="position:absolute;width:36px;height:36px;border-radius:9999px;background:${bg};opacity:0.35;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>`
          : ''
      }
      <div style="min-width:26px;height:26px;padding:0 5px;border-radius:9999px;background:${bg};color:#fff;border:2px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-family:JetBrains Mono,monospace;font-size:9px;font-weight:800;letter-spacing:0.02em;">
        ${text}
      </div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function ActiveResponsePage() {
  const navigate = useNavigate();
  const { theme, activeStationId, activeMember } = useAppContext();

  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.toArray(), []) ?? [];
  const preplans = useLiveQuery(() => db.preplans.toArray(), []) ?? [];
  const hydrants = useLiveQuery(() => db.hydrants.toArray(), []) ?? [];
  const tacticalMarkers = useLiveQuery(() => db.tacticalMarkers.toArray(), []) ?? [];
  const dispatches =
    useLiveQuery(
      () =>
        db.activeDispatches
          .toArray()
          .then((rows) => rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      []
    ) ?? [];

  const [selectedDispatchId, setSelectedDispatchId] = useState<string>('');
  const [cadModalOpen, setCadModalOpen] = useState(false);
  const [originMode, setOriginMode] = useState<'STATION' | 'GPS'>('STATION');
  const [mapStyle, setMapStyle] = useState<'STREET' | 'SATELLITE'>('STREET');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [route, setRoute] = useState<ComputedRoute | null>(null);
  const [dropPinMode, setDropPinMode] = useState(false);
  const [pendingPinCoords, setPendingPinCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [newMarkerLabel, setNewMarkerLabel] = useState('');
  const [newMarkerType, setNewMarkerType] = useState<TacticalMarkerType>('FDC');
  const [newMarkerNotes, setNewMarkerNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Layer toggles
  const [showHydrants, setShowHydrants] = useState(true);
  const [showTacticalMarkers, setShowTacticalMarkers] = useState(true);
  const [showPreplans, setShowPreplans] = useState(true);
  const [showStations, setShowStations] = useState(true);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.Layer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const csvUploadRef = useRef<HTMLInputElement>(null);

  const visibleDispatches = dispatches.filter(
    (d) => activeStationId === 'ALL' || d.stationId === activeStationId
  );
  const activeDispatch =
    visibleDispatches.find((d) => d.id === selectedDispatchId) ?? visibleDispatches[0] ?? null;

  const matchedPreplan =
    (activeDispatch?.matchedPreplanId
      ? preplans.find((p) => p.id === activeDispatch.matchedPreplanId)
      : null) ??
    (activeDispatch
      ? matchPreplanForDispatch(activeDispatch.address, activeDispatch.callType, preplans)
      : null);

  const nearestHydrants = activeDispatch
    ? findNearestHydrants(activeDispatch.lat, activeDispatch.lng, hydrants, 4)
    : [];

  const closestStation = activeDispatch
    ? findClosestStation(activeDispatch.lat, activeDispatch.lng, stations)
    : stations[0] ?? null;

  const rigMap = new Map(apparatus.map((a) => [a.id, a]));

  // Request live GPS when user toggles origin to GPS
  const handleUseGpsOrigin = () => {
    if (!('geolocation' in navigator)) {
      setFeedback('Device GPS geolocation is unavailable in this browser; routing from first-due station.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setOriginMode('GPS');
        setFeedback('Live GPS lock acquired for apparatus navigation.');
      },
      () => {
        setFeedback('GPS permission declined; routing from first-due station.');
        setOriginMode('STATION');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  // Compute driving route (OSRM online or instant offline direct bearing)
  useEffect(() => {
    if (!activeDispatch) {
      setRoute(null);
      return;
    }
    const originLat =
      originMode === 'GPS' && gpsCoords
        ? gpsCoords.lat
        : closestStation?.lat ?? DISTRICT_DEFAULT_CENTER[0];
    const originLng =
      originMode === 'GPS' && gpsCoords
        ? gpsCoords.lng
        : closestStation?.lng ?? DISTRICT_DEFAULT_CENTER[1];

    let cancelled = false;
    computeNavigationRoute(originLat, originLng, activeDispatch.lat, activeDispatch.lng).then(
      (computed) => {
        if (!cancelled) setRoute(computed);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [activeDispatch?.id, activeDispatch?.lat, activeDispatch?.lng, originMode, gpsCoords, closestStation?.id]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DISTRICT_DEFAULT_CENTER,
      zoom: 14,
      zoomControl: true,
    });

    const overlays = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    overlayGroupRef.current = overlays;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Switch tile layer for Street (Daylight/Dark) vs Satellite Imagery (+ road labels)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    if (mapStyle === 'SATELLITE') {
      const satGroup = L.layerGroup([
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19, attribution: 'Tiles &copy; Esri World Imagery' }
        ),
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19, opacity: 0.75 }
        ),
      ]).addTo(map);
      tileLayerRef.current = satGroup;
    } else {
      const tileUrl =
        theme === 'dark'
          ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
          : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      tileLayerRef.current = L.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
    }
  }, [theme, mapStyle]);

  // Handle Drop-Pin Click on Map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const onClick = (e: L.LeafletMouseEvent) => {
      if (!dropPinMode) return;
      setPendingPinCoords({ lat: Number(e.latlng.lat.toFixed(5)), lng: Number(e.latlng.lng.toFixed(5)) });
      setDropPinMode(false);
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [dropPinMode]);

  // Render markers, hydrants, FDCs, preplans, stations, and route polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Route Polyline
    if (route && route.coordinates.length >= 2) {
      L.polyline(route.coordinates, {
        color: route.source === 'OSRM_DRIVING' ? '#DC2626' : '#F59E0B',
        weight: 4.5,
        opacity: 0.9,
        dashArray: route.source === 'OFFLINE_DIRECT' ? '8 8' : undefined,
      }).addTo(group);
    }

    // 2. Fire Stations
    if (showStations) {
      for (const stn of stations) {
        if (typeof stn.lat !== 'number' || typeof stn.lng !== 'number') continue;
        L.marker([stn.lat, stn.lng], {
          icon: makeBadgeIcon('#182633', `S${stn.stationNumber}`, '#F59E0B'),
        })
          .bindPopup(`<strong>${stn.name}</strong><br/>${stn.address}`)
          .addTo(group);
      }
    }

    // 3. NFPA 291 Color-Coded Hydrants
    if (showHydrants) {
      for (const h of hydrants) {
        if (typeof h.lat !== 'number' || typeof h.lng !== 'number') continue;
        const fill = h.status === 'OUT_OF_SERVICE' ? '#475569' : HYDRANT_HEX[h.nfpa291Color];
        const label = h.status === 'OUT_OF_SERVICE' ? 'OOS' : `${Math.round(h.flowGpm / 100) / 10}k`;
        L.marker([h.lat, h.lng], {
          icon: makeBadgeIcon(fill, label, '#FFFFFF'),
        })
          .bindPopup(
            `<strong>${h.hydrantNumber}</strong> (${h.nfpa291Color} • ${h.flowGpm} GPM)<br/>${h.location}<br/>Static: ${h.staticPsi} PSI • ${h.mainSizeInches}" Main${
              h.status === 'OUT_OF_SERVICE' ? '<br/><b style="color:#dc2626">OUT OF SERVICE</b>' : ''
            }`
          )
          .addTo(group);
      }
    }

    // 4. Department Tactical POIs (FDCs, Knox Boxes, Dry Hydrants, LZs, etc.)
    if (showTacticalMarkers) {
      for (const m of tacticalMarkers) {
        const meta = MARKER_META[m.markerType];
        L.marker([m.lat, m.lng], {
          icon: makeBadgeIcon(meta.color, meta.short, '#FEF3C7'),
        })
          .bindPopup(`<strong>${m.label}</strong><br/><em>${meta.label}</em><br/>${m.notes}`)
          .addTo(group);
      }
    }

    // 5. Target Hazard Preplans (+ Auto-Rendered Shapes, Icons & Measurements for Matched Preplan)
    if (showPreplans) {
      for (const p of preplans) {
        if (typeof p.lat !== 'number' || typeof p.lng !== 'number') continue;
        L.marker([p.lat, p.lng], {
          icon: makeBadgeIcon('#334E61', 'PRE', '#8FB5C9'),
        })
          .bindPopup(
            `<strong>${p.occupancyName}</strong><br/>${p.address}<br/><b>Roof:</b> ${p.roofType}<br/><b>FDC:</b> ${p.fdcLocation}`
          )
          .addTo(group);
      }

      if (matchedPreplan) {
        for (const s of matchedPreplan.mapShapes ?? []) {
          if (s.shapeType === 'CIRCLE' && s.points[0]) {
            L.circle(s.points[0], {
              radius: (s.radiusFeet ?? 100) * 0.3048,
              color: s.color,
              fillColor: s.color,
              fillOpacity: 0.22,
              weight: 2.5,
            })
              .bindPopup(`<strong>${s.label}</strong> (${s.radiusFeet ?? 100} ft radius)`)
              .addTo(group);
          } else if (s.shapeType === 'POLYGON' && s.points.length >= 3) {
            L.polygon(s.points, {
              color: s.color,
              fillColor: s.color,
              fillOpacity: 0.24,
              weight: 2.5,
            })
              .bindPopup(`<strong>${s.label}</strong>`)
              .addTo(group);
          }
        }
        for (const m of matchedPreplan.mapMeasurements ?? []) {
          if (m.points.length >= 2) {
            L.polyline(m.points, {
              color: '#F59E0B',
              weight: 3,
              dashArray: '6 6',
            })
              .bindPopup(`<strong>${m.label}</strong>: ${formatDistanceImperial(m.distanceFeet)}`)
              .addTo(group);
          }
        }
        for (const pin of matchedPreplan.mapPins ?? []) {
          const meta = PREPLAN_PIN_META[pin.iconType];
          L.marker([pin.lat, pin.lng], {
            icon: makeBadgeIcon(meta.color, meta.short, '#FEF08A'),
          })
            .bindPopup(`<strong>${pin.label}</strong><br/><em>${meta.label}</em>`)
            .addTo(group);
        }
      }
    }

    // 6. Active Incident Pin (Pulsing Red Target)
    if (activeDispatch) {
      L.marker([activeDispatch.lat, activeDispatch.lng], {
        icon: makeBadgeIcon('#DC2626', 'INC', '#FEF08A', true),
        zIndexOffset: 1000,
      })
        .bindPopup(
          `<strong>#${activeDispatch.incidentNumber} — ${activeDispatch.callType}</strong><br/>${activeDispatch.address}`
        )
        .addTo(group);

      map.setView([activeDispatch.lat, activeDispatch.lng], 15, { animate: true });
    }
  }, [
    activeDispatch?.id,
    activeDispatch?.lat,
    activeDispatch?.lng,
    route,
    stations,
    hydrants,
    tacticalMarkers,
    preplans,
    matchedPreplan,
    showHydrants,
    showTacticalMarkers,
    showPreplans,
    showStations,
  ]);

  // ---------- CAD Ingestion Handler (Initiates Notification + Preplan Match + Map Load) ----------

  const handleCadAlertIngest = async (parsed: ParsedCadPayload) => {
    const matched = matchPreplanForDispatch(parsed.locationAddress, parsed.callDescription, preplans);

    let lat = parsed.lat ?? matched?.lat;
    let lng = parsed.lng ?? matched?.lng;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      const geocoded = await geocodeAddressOnline(parsed.locationAddress);
      if (geocoded) {
        lat = geocoded.lat;
        lng = geocoded.lng;
      } else {
        lat = DISTRICT_DEFAULT_CENTER[0] + 0.004;
        lng = DISTRICT_DEFAULT_CENTER[1] - 0.005;
      }
    }

    const closest = findClosestStation(lat, lng, stations);
    const now = new Date().toISOString();

    const newDispatch: ActiveDispatch = {
      id: generateId('dsp'),
      incidentNumber: parsed.incidentNumber,
      stationId: matched?.stationId ?? closest?.id ?? stations[0]?.id ?? 'stn-1',
      callType: parsed.callDescription || parsed.nerisTypeCode,
      nerisTypeCode: parsed.nerisTypeCode,
      address: parsed.locationAddress || matched?.address || 'Dispatched Location',
      districtZone: parsed.districtZone || 'District General',
      lat,
      lng,
      alarmAt: parsed.alarmAt || now,
      respondingUnitIds: parsed.respondingUnitIds,
      matchedPreplanId: matched?.id ?? null,
      status: 'ACTIVE',
      notes: parsed.narrativeSeed,
      createdAt: now,
      updatedAt: now,
    };

    await saveActiveDispatch(newDispatch);
    setSelectedDispatchId(newDispatch.id);

    await dispatchNotification({
      eventType: 'CAD_DISPATCH_ALERT',
      title: `CAD DISPATCH #${newDispatch.incidentNumber}: ${newDispatch.callType}`,
      body: `${newDispatch.address}${
        matched ? ` • PREPLAN MATCHED: ${matched.occupancyName} (${matched.roofType})` : ''
      }`,
      recipients: members.filter((m) => m.isActive && m.onDuty),
    });

    setFeedback(
      matched
        ? `CAD Alert #${newDispatch.incidentNumber} loaded on map — Auto-pulled Preplan: ${matched.occupancyName}!`
        : `CAD Alert #${newDispatch.incidentNumber} loaded on map (${newDispatch.address}).`
    );
  };

  const simulatePreplanDispatch = async (preplanId: string, callType: string) => {
    const target = preplans.find((p) => p.id === preplanId);
    if (!target) return;
    await handleCadAlertIngest({
      formatDetected: 'JSON',
      incidentNumber: `${new Date().getFullYear()}-${String(Math.floor(540 + Math.random() * 400)).padStart(5, '0')}`,
      locationAddress: target.address,
      districtZone: target.stationId === 'stn-1' ? 'Box 1-4' : 'Box 2-1',
      nerisTypeCode: callType.includes('Alarm') ? 'FALSE_ALARM_MALFUNCTION' : 'FIRE_STRUCTURE',
      callDescription: callType,
      alarmAt: new Date().toISOString(),
      enrouteAt: '',
      onSceneAt: '',
      lat: target.lat,
      lng: target.lng,
      respondingUnitIds: target.stationId === 'stn-1' ? ['app-e1', 'app-l1'] : ['app-r2', 'app-b2'],
      rawUnitsMatched: target.stationId === 'stn-1' ? ['Engine 1', 'Ladder 1'] : ['Rescue 2', 'Brush 2'],
      narrativeSeed: `Simulated CAD Alert for ${target.occupancyName} (${target.address}).`,
    });
  };

  const handleSaveDroppedPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPinCoords || !newMarkerLabel.trim()) return;
    await saveTacticalMarker({
      id: generateId('mrk'),
      stationId: activeStationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : activeStationId,
      label: newMarkerLabel.trim(),
      markerType: newMarkerType,
      lat: pendingPinCoords.lat,
      lng: pendingPinCoords.lng,
      notes: newMarkerNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setPendingPinCoords(null);
    setNewMarkerLabel('');
    setNewMarkerNotes('');
    setFeedback('Department tactical location pin saved offline to IndexedDB.');
  };

  const handleUploadLocationData = async (file: File) => {
    try {
      const text = await file.text();
      const imported: TacticalMarker[] = [];
      const fallbackStation = stations[0]?.id ?? 'stn-1';

      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : parsed.markers ?? [];
        for (const item of arr) {
          if (typeof item.lat === 'number' && typeof item.lng === 'number') {
            imported.push({
              id: generateId('mrk'),
              stationId: item.stationId || fallbackStation,
              label: String(item.label || item.name || 'Department POI'),
              markerType: (item.markerType as TacticalMarkerType) || 'FDC',
              lat: item.lat,
              lng: item.lng,
              notes: String(item.notes || ''),
              updatedAt: new Date().toISOString(),
            });
          }
        }
      } else {
        // CSV: label,markerType,lat,lng,notes
        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        for (let i = 1; i < lines.length; i += 1) {
          const cols = lines[i].split(',').map((c) => c.trim());
          const lat = Number(cols[2]);
          const lng = Number(cols[3]);
          if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
            imported.push({
              id: generateId('mrk'),
              stationId: fallbackStation,
              label: cols[0] || `POI #${i}`,
              markerType: (cols[1]?.toUpperCase() as TacticalMarkerType) || 'FDC',
              lat,
              lng,
              notes: cols[4] || '',
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }

      if (imported.length === 0) {
        setFeedback('No valid coordinates (lat, lng) found in uploaded file.');
        return;
      }
      await bulkImportTacticalMarkers(imported);
      setFeedback(`Uploaded ${imported.length} department tactical location markers onto the offline map.`);
    } catch {
      setFeedback('Could not parse location file. Use CSV (label,markerType,lat,lng,notes) or JSON.');
    }
  };

  const handlePromoteToNeris = async () => {
    if (!activeDispatch) return;
    await saveIncident({
      id: generateId('inc'),
      incidentNumber: activeDispatch.incidentNumber,
      stationId: activeDispatch.stationId,
      nerisTypeCode: activeDispatch.nerisTypeCode,
      locationAddress: activeDispatch.address,
      districtZone: activeDispatch.districtZone,
      alarmAt: activeDispatch.alarmAt.slice(0, 16),
      enrouteAt: '',
      onSceneAt: '',
      controlledAt: '',
      clearedAt: '',
      respondingUnitIds: activeDispatch.respondingUnitIds,
      commandOfficer: activeMember
        ? `${activeMember.rank} ${activeMember.firstName} ${activeMember.lastName}`
        : '',
      actionsTaken: [],
      narrative: `${activeDispatch.notes}${
        matchedPreplan ? `\nPreplan Referenced: ${matchedPreplan.occupancyName} (${matchedPreplan.roofType}).` : ''
      }`,
      status: 'DRAFT',
      updatedAt: new Date().toISOString(),
    });
    navigate('/modules/neris-incidents');
  };

  return (
    <div className="space-y-5">
      {/* Header & CAD Dispatch Trigger Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <Siren className="h-4 w-4" />
            <span>CAD Dispatch Map, Auto-Preplan HUD &amp; Turn-by-Turn Navigation</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Active Response &amp; CAD Map
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCadModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#B91C1C]"
          >
            <Radio className="h-4 w-4" />
            Ingest CAD / Dispatch Alert
          </button>
          <button
            type="button"
            onClick={() =>
              void simulatePreplanDispatch('pre-02', 'Commercial Fire Alarm — Westside Elementary')
            }
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#B5C7D3] bg-white px-3 py-2 text-xs font-bold text-[#182633] hover:bg-[#F2F6F9] dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-100"
          >
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Simulate CAD Page
          </button>
          <button
            type="button"
            onClick={() => csvUploadRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#B5C7D3] bg-white px-3 py-2 text-xs font-bold text-[#182633] hover:bg-[#F2F6F9] dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-100"
          >
            <Upload className="h-3.5 w-3.5 text-[#4A7C9B]" />
            Upload Dept POIs (CSV/JSON)
          </button>
          <input
            ref={csvUploadRef}
            type="file"
            accept=".csv,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadLocationData(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Active Dispatch Banner */}
      {activeDispatch && (
        <div className="rounded-xl border-2 border-[#C81E1E]/60 bg-white p-4 shadow-sm dark:border-[#DC2626]/60 dark:bg-[#182633]">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#C81E1E] px-2 py-0.5 font-mono-tabular text-[11px] font-black uppercase text-white">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-amber-300" />
                  {activeDispatch.status} • #{activeDispatch.incidentNumber}
                </span>
                <span className="font-mono-tabular rounded bg-[#E7EFF4] px-2 py-0.5 text-[11px] font-bold text-[#182633] dark:bg-[#121D27] dark:text-[#8FB5C9]">
                  {activeDispatch.districtZone}
                </span>
                {matchedPreplan && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Preplan Auto-Loaded
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black text-[#0F172A] dark:text-white">
                {activeDispatch.callType} — {activeDispatch.address}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  Units:{' '}
                  <strong>
                    {activeDispatch.respondingUnitIds
                      .map((id) => rigMap.get(id)?.unitDesignator ?? id)
                      .join(', ') || 'Pending Assignment'}
                  </strong>
                </span>
                {route && (
                  <>
                    <span>•</span>
                    <span className="font-mono-tabular font-bold text-[#C81E1E] dark:text-amber-400">
                      ETA ~{route.durationMinutes} min ({route.distanceMiles} mi)
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ACTIVE', 'ENROUTE', 'ON_SCENE', 'CLEARED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => void saveActiveDispatch({ ...activeDispatch, status: st })}
                  className={`rounded-[4px] px-2.5 py-1.5 text-[11px] font-bold transition ${
                    activeDispatch.status === st
                      ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'border border-[#B5C7D3] bg-[#F4F6F8] text-[#334E61] hover:bg-white dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-300'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}

              <button
                type="button"
                onClick={() => void handlePromoteToNeris()}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Promote to NERIS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Tactical Map (Left 8 cols) + Preplan & Navigation HUD (Right 4 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Map Column */}
        <div className="space-y-3 xl:col-span-8">
          {/* Layer Toggle Toolbar + Drop Pin */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C6D4DE] bg-white px-3.5 py-2.5 dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Layers:
              </span>
              {[
                { label: `Hydrants (${hydrants.length})`, on: showHydrants, toggle: () => setShowHydrants((v) => !v) },
                { label: `FDC / POIs (${tacticalMarkers.length})`, on: showTacticalMarkers, toggle: () => setShowTacticalMarkers((v) => !v) },
                { label: `Preplans (${preplans.length})`, on: showPreplans, toggle: () => setShowPreplans((v) => !v) },
                { label: `Stations (${stations.length})`, on: showStations, toggle: () => setShowStations((v) => !v) },
              ].map((l) => (
                <button
                  key={l.label}
                  type="button"
                  onClick={l.toggle}
                  className={`rounded-[3px] border px-2 py-1 text-[11px] font-bold transition ${
                    l.on
                      ? 'border-[#334E61] bg-[#182633] text-white dark:border-amber-500/60 dark:bg-amber-500/20 dark:text-amber-300'
                      : 'border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-[4px] border border-[#B5C7D3] bg-[#F4F6F8] p-0.5 dark:border-[#334E61] dark:bg-[#121D27]">
                {(['STREET', 'SATELLITE'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setMapStyle(style)}
                    className={`rounded-[3px] px-2 py-0.5 text-[10px] font-bold transition ${
                      mapStyle === style
                        ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {style === 'STREET' ? 'Street' : 'Satellite'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDropPinMode((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-bold transition ${
                  dropPinMode
                    ? 'bg-[#C81E1E] text-white animate-pulse'
                    : 'border border-[#B5C7D3] bg-[#E7EFF4] text-[#182633] hover:bg-white dark:border-[#334E61] dark:bg-[#121D27] dark:text-[#8FB5C9]'
                }`}
              >
                <MapPinPlus className="h-3.5 w-3.5" />
                {dropPinMode ? 'Click Map to Drop Pin...' : 'Drop FDC / POI Pin'}
              </button>
            </div>
          </div>

          {/* Drop Pin Mini Form */}
          {pendingPinCoords && (
            <form
              onSubmit={handleSaveDroppedPin}
              className="grid grid-cols-1 gap-2 rounded-xl border border-amber-500/50 bg-white p-3.5 sm:grid-cols-4 dark:bg-[#182633]"
            >
              <input
                type="text"
                required
                placeholder="Pin Label (e.g., FDC West Wall)"
                value={newMarkerLabel}
                onChange={(e) => setNewMarkerLabel(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <select
                value={newMarkerType}
                onChange={(e) => setNewMarkerType(e.target.value as TacticalMarkerType)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(Object.keys(MARKER_META) as TacticalMarkerType[]).map((k) => (
                  <option key={k} value={k}>
                    {MARKER_META[k].label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Tactical note..."
                value={newMarkerNotes}
                onChange={(e) => setNewMarkerNotes(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setPendingPinCoords(null)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  Save Pin
                </button>
              </div>
            </form>
          )}

          {/* Leaflet Map Container */}
          <div className="relative overflow-hidden rounded-xl border border-[#C6D4DE] bg-slate-900 shadow-sm dark:border-[#263B4D]">
            <div ref={mapContainerRef} className="h-[460px] w-full z-10" />
          </div>

          {/* External Turn-by-Turn Cab Navigation + Route Steps */}
          {activeDispatch && (
            <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#263B4D]">
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-[#C81E1E] dark:text-amber-400" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A] dark:text-white">
                    Apparatus Navigation &amp; Turn-by-Turn
                  </h4>
                  {route && (
                    <span className="font-mono-tabular rounded bg-[#E7EFF4] px-2 py-0.5 text-[11px] font-bold text-[#182633] dark:bg-[#121D27] dark:text-amber-300">
                      {route.distanceMiles} mi • ~{route.durationMinutes} min (
                      {route.source === 'OSRM_DRIVING' ? 'Live Route' : 'Offline Bearing'})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOriginMode('STATION')}
                    className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-bold ${
                      originMode === 'STATION'
                        ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                        : 'border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Building2 className="h-3 w-3" />
                    From Station
                  </button>
                  <button
                    type="button"
                    onClick={handleUseGpsOrigin}
                    className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-bold ${
                      originMode === 'GPS'
                        ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                        : 'border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <LocateFixed className="h-3 w-3" />
                    My GPS
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${activeDispatch.lat},${activeDispatch.lng}&travelmode=driving`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[4px] bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-500"
                  >
                    Google Maps <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={`https://maps.apple.com/?daddr=${activeDispatch.lat},${activeDispatch.lng}&dirflg=d`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[4px] bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-700"
                  >
                    Apple Maps <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {route && (
                <ol className="mt-3 max-h-36 space-y-1.5 overflow-y-auto pr-1 text-xs text-slate-700 dark:text-slate-300">
                  {route.steps.map((step, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2">
                      <span>
                        <strong className="font-mono-tabular text-slate-400">{idx + 1}.</strong>{' '}
                        {step.instruction}
                      </span>
                      <span className="font-mono-tabular shrink-0 text-[11px] font-semibold text-slate-500">
                        {formatDistanceImperial(step.distanceFeet)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>

        {/* Right HUD Column: Auto-Matched Preplan + Nearest Hydrants + Recent CAD Feed */}
        <div className="space-y-4 xl:col-span-4">
          {/* Auto-Matched Preplan Tactical Card */}
          <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                <Compass className="h-4 w-4" />
                Auto-Matched Preplan HUD
              </span>
              {matchedPreplan && (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  Offline Match
                </span>
              )}
            </div>

            {matchedPreplan ? (
              <div className="space-y-2.5 text-xs">
                <div>
                  <h4 className="text-base font-black text-[#0F172A] dark:text-white">
                    {matchedPreplan.occupancyName}
                  </h4>
                  <p className="text-slate-500 dark:text-slate-400">
                    {matchedPreplan.constructionType} • {matchedPreplan.stories}{' '}
                    {matchedPreplan.stories === 1 ? 'Story' : 'Stories'} •{' '}
                    {matchedPreplan.sprinklered ? 'Sprinklered' : 'Non-Sprinklered'}
                  </p>
                </div>

                {/* Roof / Floor Truss Warning */}
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-800 dark:text-rose-200">
                  <div className="flex items-center gap-1.5 font-extrabold uppercase text-[10px]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Structural / Truss Alert
                  </div>
                  <p className="mt-1 font-semibold">{matchedPreplan.roofType}</p>
                  {matchedPreplan.floorTrussAlert && (
                    <p className="mt-0.5 text-[11px] opacity-90">{matchedPreplan.floorTrussAlert}</p>
                  )}
                </div>

                <div className="space-y-1.5 rounded-lg border border-[#C6D4DE] bg-[#F4F6F8] p-2.5 dark:border-[#263B4D] dark:bg-[#121D27]">
                  <div>
                    <strong>FDC:</strong> {matchedPreplan.fdcLocation || 'None'}
                  </div>
                  <div className="flex items-start gap-1">
                    <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>
                      <strong>Knox Box:</strong> {matchedPreplan.knoxBoxLocation || 'None'}
                    </span>
                  </div>
                  {matchedPreplan.firePumpRiserRoom && (
                    <div>
                      <strong>Riser / Pump:</strong> {matchedPreplan.firePumpRiserRoom}
                    </div>
                  )}
                  <div className="flex items-start gap-1">
                    <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>
                      <strong>Utilities:</strong> {matchedPreplan.utilityShutoffs}
                    </span>
                  </div>
                  {matchedPreplan.tier2HazmatNotes && (
                    <div className="flex items-start gap-1 text-rose-700 dark:text-rose-300">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        <strong>Tier II:</strong> {matchedPreplan.tier2HazmatNotes}
                      </span>
                    </div>
                  )}
                </div>

                {matchedPreplan.tacticalNotes && (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] leading-relaxed text-slate-800 dark:text-slate-200">
                    <strong>Tactical Approach:</strong> {matchedPreplan.tacticalNotes}
                  </p>
                )}

                {(matchedPreplan.attachments ?? []).length > 0 && (
                  <div className="space-y-1.5 rounded-[4px] border border-[#C6D4DE] bg-[#F4F6F8] p-2.5 dark:border-[#263B4D] dark:bg-[#121D27]">
                    <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#334E61] dark:text-[#8FB5C9]">
                      Attached ERPs &amp; Site Docs ({matchedPreplan.attachments!.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {matchedPreplan.attachments!.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => {
                            try {
                              const [header, b64] = att.dataUrl.split(',');
                              const mime =
                                att.mimeType ||
                                header.match(/data:(.*?);/)?.[1] ||
                                'application/octet-stream';
                              const binary = atob(b64 ?? '');
                              const bytes = new Uint8Array(binary.length);
                              for (let i = 0; i < binary.length; i += 1) {
                                bytes[i] = binary.charCodeAt(i);
                              }
                              const blob = new Blob([bytes], { type: mime });
                              const url = URL.createObjectURL(blob);
                              window.open(url, '_blank', 'noopener,noreferrer');
                              setTimeout(() => URL.revokeObjectURL(url), 60_000);
                            } catch {
                              const a = document.createElement('a');
                              a.href = att.dataUrl;
                              a.download = att.fileName;
                              a.click();
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-[3px] border border-[#C6D4DE] bg-white px-2 py-1 text-[11px] font-bold text-[#0F172A] hover:border-[#C81E1E] dark:border-[#334E61] dark:bg-[#182633] dark:text-white"
                        >
                          <FileText className="h-3 w-3 text-[#C81E1E] dark:text-amber-400" />
                          <span className="max-w-[160px] truncate">{att.fileName}</span>
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                No target hazard preplan on file for this address. Nearby hydrants and department POIs are still plotted on the map.
              </p>
            )}
          </div>

          {/* Nearest NFPA 291 Hydrants (Sorted by Distance) */}
          <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#334E61] dark:text-[#8FB5C9]">
              <Droplets className="h-4 w-4 text-sky-500" />
              Nearest NFPA 291 Water Supply
            </div>
            <div className="space-y-2">
              {nearestHydrants.map(({ hydrant, distanceFeet }) => (
                <div
                  key={hydrant.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F4F6F8] px-3 py-2 text-xs dark:border-[#263B4D] dark:bg-[#121D27]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            hydrant.status === 'OUT_OF_SERVICE'
                              ? '#64748b'
                              : HYDRANT_HEX[hydrant.nfpa291Color],
                        }}
                      />
                      <span className="font-mono-tabular font-bold text-[#0F172A] dark:text-white">
                        {hydrant.hydrantNumber}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                        {hydrant.flowGpm} GPM
                      </span>
                      {hydrant.status === 'OUT_OF_SERVICE' && (
                        <span className="rounded bg-rose-600 px-1 text-[9px] font-bold text-white">
                          OOS
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {hydrant.location}
                    </p>
                  </div>
                  <span className="font-mono-tabular shrink-0 rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#182633] ring-1 ring-slate-200 dark:bg-[#182633] dark:text-amber-300 dark:ring-[#334E61]">
                    {formatDistanceImperial(distanceFeet)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent CAD Dispatches Switcher */}
          {visibleDispatches.length > 1 && (
            <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Recent CAD Dispatches ({visibleDispatches.length})
              </h4>
              <div className="space-y-1.5">
                {visibleDispatches.slice(0, 5).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDispatchId(d.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      activeDispatch?.id === d.id
                        ? 'border-[#C81E1E] bg-[#FEF2F2] dark:border-amber-500 dark:bg-[#121D27]'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-[#263B4D] dark:hover:bg-[#121D27]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#0F172A] dark:text-white">
                        #{d.incidentNumber} • {d.callType}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">{d.address}</div>
                    </div>
                    <span className="font-mono-tabular ml-2 shrink-0 text-[10px] font-bold uppercase text-[#C81E1E] dark:text-amber-400">
                      {d.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <CadImportModal
        open={cadModalOpen}
        fleet={apparatus}
        onClose={() => setCadModalOpen(false)}
        onImport={(parsed) => void handleCadAlertIngest(parsed)}
      />
    </div>
  );
}
