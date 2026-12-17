import type { Apparatus, NerisIncidentType } from '../types/models';

export interface ParsedCadPayload {
  formatDetected: 'JSON' | 'CSV' | 'DISPATCH_TEXT';
  incidentNumber: string;
  locationAddress: string;
  districtZone: string;
  nerisTypeCode: NerisIncidentType;
  callDescription: string;
  alarmAt: string;
  enrouteAt: string;
  onSceneAt: string;
  lat?: number;
  lng?: number;
  respondingUnitIds: string[];
  rawUnitsMatched: string[];
  narrativeSeed: string;
}

function toDateTimeLocal(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(
      parsed.getHours()
    )}:${pad(parsed.getMinutes())}`;
  }
  // Match HH:MM or HH:MM:SS on today's date
  const timeMatch = trimmed.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
  if (timeMatch) {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      Number(timeMatch[1])
    )}:${timeMatch[2]}`;
  }
  return '';
}

function inferNerisType(text: string): NerisIncidentType {
  const lower = text.toLowerCase();
  if (lower.includes('structure') || lower.includes('house fire') || lower.includes('building fire')) {
    return 'FIRE_STRUCTURE';
  }
  if (lower.includes('brush') || lower.includes('grass') || lower.includes('wildland')) {
    return 'FIRE_WILDLAND';
  }
  if (lower.includes('rubbish') || lower.includes('trash') || lower.includes('dumpster')) {
    return 'FIRE_RUBBISH';
  }
  if (lower.includes('vehicle fire') || lower.includes('car fire')) {
    return 'FIRE_VEHICLE';
  }
  if (lower.includes('mva') || lower.includes('mvc') || lower.includes('crash') || lower.includes('accident') || lower.includes('extrication')) {
    return 'RESCUE_MVC';
  }
  if (lower.includes('gas') || lower.includes('odor') || lower.includes('hazmat') || lower.includes('co alarm')) {
    return 'HAZMAT_GAS';
  }
  if (lower.includes('lift assist') || lower.includes('public assist') || lower.includes('service call')) {
    return 'SERVICE_LIFT_ASSIST';
  }
  if (lower.includes('cancel') || lower.includes('good intent')) {
    return 'GOOD_INTENT_CANCELLED';
  }
  if (lower.includes('false alarm') || lower.includes('malfunction') || lower.includes('fire alarm') || lower.includes('afa')) {
    return 'FALSE_ALARM_MALFUNCTION';
  }
  if (lower.includes('rescue') || lower.includes('rope') || lower.includes('water')) {
    return 'RESCUE_TECH';
  }
  return 'SERVICE_ALARM';
}

function matchApparatusUnits(rawText: string, fleet: Apparatus[]): { ids: string[]; labels: string[] } {
  const upper = rawText.toUpperCase();
  const ids: string[] = [];
  const labels: string[] = [];

  for (const rig of fleet) {
    const desig = rig.unitDesignator.toUpperCase();
    const radio = rig.radioId.toUpperCase();
    const compactRadio = radio.replace(/[^A-Z0-9]/g, '');
    const compactText = upper.replace(/[^A-Z0-9 ]/g, ' ');

    const matched =
      upper.includes(desig) ||
      (radio.length >= 2 && new RegExp(`\\b${radio.replace('-', '[- ]?')}\\b`, 'i').test(upper)) ||
      (compactRadio.length >= 2 && new RegExp(`\\b${compactRadio}\\b`, 'i').test(compactText));

    if (matched) {
      ids.push(rig.id);
      labels.push(rig.unitDesignator);
    }
  }
  return { ids, labels };
}

export function parseCadInput(rawInput: string, fleet: Apparatus[]): ParsedCadPayload {
  const trimmed = rawInput.trim();
  const fallbackNumber = `${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 89999))}`;

  // 1. Try JSON (Active911 / IamResponding / generic CAD JSON)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const obj = Array.isArray(parsed) ? parsed[0] : parsed;
      if (obj && typeof obj === 'object') {
        const record = obj as Record<string, unknown>;
        const incNum = String(
          record.incidentNumber ?? record.cad_code ?? record.call_id ?? record.run_number ?? fallbackNumber
        );
        const addr = String(
          record.address ?? record.location ?? record.locationAddress ?? ''
        );
        const desc = String(
          record.description ?? record.call_type ?? record.nature ?? record.title ?? ''
        );
        const zone = String(record.box ?? record.zone ?? record.district ?? record.map_code ?? '');
        const unitsRaw = Array.isArray(record.units)
          ? record.units.join(' ')
          : String(record.units ?? record.apparatus ?? '');
        const matched = matchApparatusUnits(`${unitsRaw} ${desc}`, fleet);

        const alarmAt = toDateTimeLocal(
          String(record.alarmAt ?? record.timestamp ?? record.dispatched_at ?? record.created_at ?? '')
        );
        const enrouteAt = toDateTimeLocal(String(record.enrouteAt ?? record.enroute_at ?? ''));
        const onSceneAt = toDateTimeLocal(String(record.onSceneAt ?? record.on_scene_at ?? ''));
        const rawLat = Number(record.lat ?? record.latitude);
        const rawLng = Number(record.lng ?? record.lon ?? record.longitude);

        return {
          formatDetected: 'JSON',
          incidentNumber: incNum,
          locationAddress: addr,
          districtZone: zone,
          nerisTypeCode: inferNerisType(desc),
          callDescription: desc,
          alarmAt,
          enrouteAt,
          onSceneAt,
          lat: !Number.isNaN(rawLat) && rawLat !== 0 ? rawLat : undefined,
          lng: !Number.isNaN(rawLng) && rawLng !== 0 ? rawLng : undefined,
          respondingUnitIds: matched.ids,
          rawUnitsMatched: matched.labels,
          narrativeSeed: `CAD JSON Import (${incNum}): Dispatched for ${desc || 'incident'} at ${addr || 'location'}. Units: ${
            matched.labels.join(', ') || unitsRaw || 'TBD'
          }.`,
        };
      }
    } catch {
      // Fall through to CSV / text parser
    }
  }

  // 2. Try CSV (2+ lines with comma-separated header)
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2 && lines[0].includes(',') && lines[1].includes(',')) {
    const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
    const values = lines[1].split(',').map((v) => v.replace(/^"|"$/g, '').trim());
    const getCol = (...names: string[]) => {
      for (const n of names) {
        const idx = headers.findIndex((h) => h.includes(n));
        if (idx !== -1 && values[idx]) return values[idx];
      }
      return '';
    };

    const incNum = getCol('incident', 'run', 'cad', 'id') || fallbackNumber;
    const addr = getCol('address', 'location', 'street');
    const desc = getCol('type', 'nature', 'call', 'desc');
    const zone = getCol('box', 'zone', 'district');
    const unitsStr = getCol('unit', 'apparatus', 'rig');
    const matched = matchApparatusUnits(unitsStr || lines[1], fleet);

    return {
      formatDetected: 'CSV',
      incidentNumber: incNum,
      locationAddress: addr,
      districtZone: zone,
      nerisTypeCode: inferNerisType(desc),
      callDescription: desc,
      alarmAt: toDateTimeLocal(getCol('alarm', 'dispatch', 'time', 'date')),
      enrouteAt: toDateTimeLocal(getCol('enroute')),
      onSceneAt: toDateTimeLocal(getCol('scene', 'arrival')),
      respondingUnitIds: matched.ids,
      rawUnitsMatched: matched.labels,
      narrativeSeed: `CAD CSV Import (${incNum}): Dispatched for ${desc || 'incident'} at ${addr || 'location'}. Units: ${
        matched.labels.join(', ') || unitsStr || 'TBD'
      }.`,
    };
  }

  // 3. Raw Dispatch Email / Pager Text Parser
  const extractField = (regex: RegExp) => {
    const m = trimmed.match(regex);
    return m ? m[1].trim() : '';
  };

  const incNum =
    extractField(/(?:INCIDENT|INC|RUN|CAD|CALL)\s*(?:#|NO\.?|ID)?[:\s]+([A-Z0-9-]+)/i) ||
    fallbackNumber;
  const addr = extractField(/(?:ADDRESS|ADDR|LOC|LOCATION)[:\s]+([^\n;]+)/i);
  const desc = extractField(/(?:NATURE|CALL TYPE|TYPE|DESC|DESCRIPTION)[:\s]+([^\n;]+)/i);
  const zone = extractField(/(?:BOX|ZONE|DISTRICT|BEAT|GRID)[:\s]+([^\n;]+)/i);
  const alarmRaw = extractField(/(?:DISPATCH|ALARM|TIME|SENT)[:\s]+([^\n;]+)/i);
  const enrouteRaw = extractField(/(?:ENROUTE|EN ROUTE)[:\s]+([^\n;]+)/i);
  const onSceneRaw = extractField(/(?:ON SCENE|ARRIVED|ARRIVAL)[:\s]+([^\n;]+)/i);
  const latRaw = Number(extractField(/(?:LAT|LATITUDE)[:\s]+(-?\d+\.\d+)/i));
  const lngRaw = Number(extractField(/(?:LON|LNG|LONGITUDE)[:\s]+(-?\d+\.\d+)/i));

  const matched = matchApparatusUnits(trimmed, fleet);

  return {
    formatDetected: 'DISPATCH_TEXT',
    incidentNumber: incNum,
    locationAddress: addr,
    districtZone: zone,
    nerisTypeCode: inferNerisType(desc || trimmed),
    callDescription: desc || 'Dispatch Page',
    alarmAt: toDateTimeLocal(alarmRaw),
    enrouteAt: toDateTimeLocal(enrouteRaw),
    onSceneAt: toDateTimeLocal(onSceneRaw),
    lat: !Number.isNaN(latRaw) && latRaw !== 0 ? latRaw : undefined,
    lng: !Number.isNaN(lngRaw) && lngRaw !== 0 ? lngRaw : undefined,
    respondingUnitIds: matched.ids,
    rawUnitsMatched: matched.labels,
    narrativeSeed: `CAD Dispatch Import (${incNum}): ${desc || 'Incident'} at ${
      addr || 'dispatched location'
    }. Units assigned: ${matched.labels.join(', ') || 'See CAD log'}.`,
  };
}
