import type { Hydrant, Station, TacticalPreplan } from '../types/models';

export const DISTRICT_DEFAULT_CENTER: [number, number] = [44.9591, -89.6301];

export function haversineFeet(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 20902231; // Earth radius in feet
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistanceImperial(feet: number): string {
  if (feet < 1000) return `${feet} ft`;
  return `${(feet / 5280).toFixed(2)} mi`;
}

export function normalizeAddressTokens(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches an incoming CAD address or call description against locally cached IndexedDB Preplans.
 * Works 100% offline in <5ms.
 */
export function matchPreplanForDispatch(
  address: string,
  callDescription: string,
  preplans: TacticalPreplan[]
): TacticalPreplan | null {
  const normAddr = normalizeAddressTokens(address);
  const normDesc = normalizeAddressTokens(callDescription);
  if (!normAddr && !normDesc) return null;

  // 1. Exact or substring street number + street name match
  for (const p of preplans) {
    const pAddr = normalizeAddressTokens(p.address);
    const pStreet = pAddr.split(' pine valley')[0].trim();
    const pName = normalizeAddressTokens(p.occupancyName);

    if (
      (pStreet.length >= 6 && normAddr.includes(pStreet)) ||
      (normAddr.length >= 6 && pAddr.includes(normAddr)) ||
      (pName.length >= 5 && (normAddr.includes(pName) || normDesc.includes(pName)))
    ) {
      return p;
    }
  }

  // 2. Fuzzy token overlap (e.g., "910 industrial" or "2100 ridgeway")
  const addrTokens = new Set(normAddr.split(' ').filter((t) => t.length >= 3));
  let best: TacticalPreplan | null = null;
  let bestScore = 0;

  for (const p of preplans) {
    const pTokens = normalizeAddressTokens(`${p.address} ${p.occupancyName}`).split(' ');
    let score = 0;
    for (const t of pTokens) {
      if (addrTokens.has(t)) score += 1;
    }
    if (score >= 2 && score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  return best;
}

export function findNearestHydrants(
  lat: number,
  lng: number,
  hydrants: Hydrant[],
  limit = 4
): { hydrant: Hydrant; distanceFeet: number }[] {
  return hydrants
    .filter((h) => typeof h.lat === 'number' && typeof h.lng === 'number')
    .map((hydrant) => ({
      hydrant,
      distanceFeet: haversineFeet(lat, lng, hydrant.lat!, hydrant.lng!),
    }))
    .sort((a, b) => a.distanceFeet - b.distanceFeet)
    .slice(0, limit);
}

export function findClosestStation(
  lat: number,
  lng: number,
  stations: Station[]
): Station | null {
  const withCoords = stations.filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number');
  if (withCoords.length === 0) return stations[0] ?? null;
  return withCoords.sort(
    (a, b) => haversineFeet(lat, lng, a.lat!, a.lng!) - haversineFeet(lat, lng, b.lat!, b.lng!)
  )[0];
}

export async function geocodeAddressOnline(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  if (!address.trim() || typeof navigator === 'undefined' || !navigator.onLine) {
    return null;
  }
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
      address
    )}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = (await res.json()) as { lat?: string; lon?: string }[];
    if (data[0]?.lat && data[0]?.lon) {
      return { lat: Number(data[0].lat), lng: Number(data[0].lon) };
    }
    return null;
  } catch {
    return null;
  }
}

export interface RouteStep {
  instruction: string;
  distanceFeet: number;
}

export interface ComputedRoute {
  source: 'OSRM_DRIVING' | 'OFFLINE_DIRECT';
  coordinates: [number, number][]; // [lat, lng]
  distanceMiles: number;
  durationMinutes: number;
  steps: RouteStep[];
}

export async function computeNavigationRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<ComputedRoute> {
  const directFeet = haversineFeet(fromLat, fromLng, toLat, toLng);
  const fallback: ComputedRoute = {
    source: 'OFFLINE_DIRECT',
    coordinates: [
      [fromLat, fromLng],
      [toLat, toLng],
    ],
    distanceMiles: Number((directFeet / 5280).toFixed(2)),
    durationMinutes: Math.max(1, Math.round((directFeet / 5280 / 35) * 60)),
    steps: [
      {
        instruction: 'Offline direct bearing displayed — use external cab GPS or local street knowledge.',
        distanceFeet: directFeet,
      },
    ],
  };

  if (typeof navigator === 'undefined' || !navigator.onLine) {
    return fallback;
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url);
    if (!res.ok) return fallback;
    const json = (await res.json()) as {
      routes?: {
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
        legs?: {
          steps?: {
            distance: number;
            name?: string;
            maneuver?: { type?: string; modifier?: string };
          }[];
        }[];
      }[];
    };

    const route = json.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) return fallback;

    const coordinates: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [
      lat,
      lng,
    ]);
    const steps: RouteStep[] = (route.legs?.[0]?.steps ?? [])
      .slice(0, 12)
      .map((s) => {
        const action = s.maneuver?.type ?? 'continue';
        const mod = s.maneuver?.modifier ? ` ${s.maneuver.modifier}` : '';
        const road = s.name ? ` onto ${s.name}` : '';
        return {
          instruction: `${action.charAt(0).toUpperCase() + action.slice(1)}${mod}${road}`,
          distanceFeet: Math.round(s.distance * 3.28084),
        };
      });

    return {
      source: 'OSRM_DRIVING',
      coordinates,
      distanceMiles: Number((route.distance / 1609.344).toFixed(2)),
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
      steps: steps.length > 0 ? steps : fallback.steps,
    };
  } catch {
    return fallback;
  }
}
