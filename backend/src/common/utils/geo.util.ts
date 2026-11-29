/**
 * Utilidades geoespaciales y resolución territorial de colonias
 * para la Zona Metropolitana de Torreón / La Laguna.
 */

export const TORREON_BOUNDS = {
  minLat: 25.4,
  maxLat: 25.7,
  minLng: -103.6,
  maxLng: -103.2,
  centerLat: 25.5428,
  centerLng: -103.4068,
};

export interface ColoniaZoneCentroid {
  name: string;
  lat: number;
  lng: number;
}

export const TORREON_COLONIA_ZONES: ColoniaZoneCentroid[] = [
  { name: 'Primero de Cobián Centro', lat: 25.5439, lng: -103.4616 },
  { name: 'Centro', lat: 25.5395, lng: -103.4485 },
  { name: 'Moderna', lat: 25.5515, lng: -103.457 },
  { name: 'Navarro', lat: 25.5592, lng: -103.4321 },
  { name: 'Ampliación Los Ángeles', lat: 25.551, lng: -103.427 },
  { name: 'Torreón Jardín', lat: 25.528, lng: -103.424 },
  { name: 'Campestre La Rosita', lat: 25.5205, lng: -103.4135 },
  { name: 'Ampliación La Rosita', lat: 25.518, lng: -103.4275 },
  { name: 'Nuevo Torreón', lat: 25.5425, lng: -103.4068 },
  { name: 'Diagonal de las Fuentes', lat: 25.5295, lng: -103.404 },
  { name: 'Villa Jacarandas', lat: 25.5655, lng: -103.4285 },
  { name: 'Jacarandas', lat: 25.569, lng: -103.424 },
  { name: 'San Isidro', lat: 25.5615, lng: -103.4195 },
  { name: 'Residencial El Fresno', lat: 25.5735, lng: -103.409 },
  { name: 'Ciudad Industrial', lat: 25.579, lng: -103.393 },
  { name: 'Viñedos', lat: 25.6115, lng: -103.396 },
  { name: 'Senderos', lat: 25.596, lng: -103.382 },
  { name: 'Residencial del Norte', lat: 25.536, lng: -103.383 },
  { name: 'Fuentes del Sur', lat: 25.512, lng: -103.395 },
  { name: 'La Merced', lat: 25.516, lng: -103.385 },
  { name: 'Las Torres', lat: 25.5085, lng: -103.376 },
  { name: 'Roma', lat: 25.525, lng: -103.375 },
  { name: 'Las Etnias', lat: 25.5525, lng: -103.3765 },
  { name: 'San Antonio', lat: 25.564, lng: -103.368 },
  { name: 'Sol de Oriente', lat: 25.522, lng: -103.338 },
  { name: 'Ejido La Joya', lat: 25.542, lng: -103.338 },
  { name: 'Ejido El Águila (Zona UTT)', lat: 25.533, lng: -103.3195 },
  { name: 'Villas Universidad', lat: 25.5255, lng: -103.323 },
];

const SORTED_KNOWN_COLONIAS = [...TORREON_COLONIA_ZONES]
  .map((z) => z.name)
  .sort((a, b) => b.length - a.length);

const IGNORED_LOCATION_TOKENS = new Set([
  'torreon',
  'coah',
  'coah.',
  'coahuila',
  'coahuila de zaragoza',
  'mexico',
  'la laguna',
  'matamoros',
  'gomez palacio',
  'lerdo',
]);

const STREET_PREFIX_REGEX =
  /^(?:av\.?|avenida|blvd\.?|bulevar|boulevard|calle|calz\.?|calzada|carr\.?|carretera|periferico|paseo|priv\.?|privada|cda\.?|cerrada|andador|autopista|libramiento|entre\s)/i;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function cleanColoniaLabel(raw: string): string {
  return raw
    .replace(/^\b\d{5}\b\s*/g, '')
    .replace(/\s*\b\d{5}\b$/g, '')
    .replace(/^(?:col(?:onia|\.)?|fracc(?:ionamiento|\.)?)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isWithinTorreonJurisdiction(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= TORREON_BOUNDS.minLat &&
    lat <= TORREON_BOUNDS.maxLat &&
    lng >= TORREON_BOUNDS.minLng &&
    lng <= TORREON_BOUNDS.maxLng
  );
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function estimateEtaMinutes(distanceKm: number): number {
  const avgUrbanSpeedKmH = 24;
  return Math.max(2, Math.round((distanceKm / avgUrbanSpeedKmH) * 60));
}

/**
 * Determina la colonia o sector urbano de un reporte combinando:
 * 1) Prefijos explícitos (Col., Colonia, Fracc., Residencial, Ejido, Ampliación) en addressReference.
 * 2) Coincidencia exacta con el catálogo de colonias de Torreón.
 * 3) Segundo segmento en direcciones geocodificadas "Calle, Colonia, Torreón".
 * 4) Proximidad geoespacial (PostGIS lat/lng) al centroide de colonia más cercano.
 */
export function resolveColoniaForReport(
  addressReference?: string | null,
  lat?: number | null,
  lng?: number | null,
): string {
  const sanitized = (addressReference ?? '')
    .replace(/ubicaci[oó]n\s+gps\s*\([^)]*\)/gi, '')
    .replace(/\([^)]*\)/g, '')
    .trim();

  if (sanitized) {
    // 1. Prefijo explícito que se conserva en el nombre (Residencial, Ejido, Ampliación)
    const keepPrefixMatch = sanitized.match(
      /\b((?:Residencial|Ejido|Amp(?:liaci[oó]n|\.)?)\s+[^,.;]+)/i,
    );
    if (keepPrefixMatch?.[1]) {
      const cleaned = keepPrefixMatch[1]
        .replace(/^Amp\.?\s+/i, 'Ampliación ')
        .replace(/\s+/g, ' ')
        .trim();
      const normalizedCleaned = normalizeText(cleaned);
      const canonical = SORTED_KNOWN_COLONIAS.find(
        (c) => normalizeText(c) === normalizedCleaned,
      );
      if (canonical) return canonical;
      if (cleaned.length >= 3) return cleaned;
    }

    // Prefijo explícito Col. / Colonia / Fracc. / Fraccionamiento
    const stripPrefixMatch = sanitized.match(
      /\b(?:Col(?:onia|\.)?|Fracc(?:ionamiento|\.)?)\s+([^,.;]+)/i,
    );
    if (stripPrefixMatch?.[1]) {
      const cleaned = cleanColoniaLabel(stripPrefixMatch[1]);
      if (cleaned.length >= 2) {
        const normalizedCleaned = normalizeText(cleaned);
        const canonical = SORTED_KNOWN_COLONIAS.find(
          (c) => normalizeText(c) === normalizedCleaned,
        );
        return canonical ?? cleaned;
      }
    }

    // 2. Segmento explícito de colonia en formato "Calle #123, Colonia, Torreón, Coah."
    const meaningfulSegments = sanitized
      .split(',')
      .map((part) => cleanColoniaLabel(part))
      .filter((part) => {
        if (!part || part.length < 3) return false;
        const norm = normalizeText(part);
        if (IGNORED_LOCATION_TOKENS.has(norm)) return false;
        if (/^\d+$/.test(norm)) return false;
        return true;
      });

    if (meaningfulSegments.length >= 2) {
      const candidate = meaningfulSegments[1];
      const normCandidate = normalizeText(candidate);
      if (!STREET_PREFIX_REGEX.test(normCandidate)) {
        const canonical = SORTED_KNOWN_COLONIAS.find(
          (c) => normalizeText(c) === normCandidate,
        );
        return canonical ?? candidate;
      }
    }

    // 3. Coincidencia contra catálogo conocido de colonias en cadenas sin comas
    const normalizedSanitized = normalizeText(sanitized);
    for (const known of SORTED_KNOWN_COLONIAS) {
      const normKnown = normalizeText(known);
      const escaped = normKnown.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const boundaryRegex = new RegExp(
        `(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`,
      );
      if (boundaryRegex.test(normalizedSanitized)) {
        return known;
      }
    }
  }

  // 4. Fallback geoespacial usando coordenadas GPS del reporte
  if (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
  ) {
    let closestZone: ColoniaZoneCentroid | null = null;
    let minDistance = Infinity;

    for (const zone of TORREON_COLONIA_ZONES) {
      const dist = haversineDistanceMeters(lat, lng, zone.lat, zone.lng);
      if (dist < minDistance) {
        minDistance = dist;
        closestZone = zone;
      }
    }

    if (closestZone && minDistance <= 4500) {
      return closestZone.name;
    }
  }

  return 'Zona Urbana Torreón';
}
