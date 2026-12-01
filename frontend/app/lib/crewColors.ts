export const CREW_ZONE_PALETTE = [
  '#2563eb', // Azul
  '#059669', // Esmeralda
  '#ea580c', // Naranja
  '#7c3aed', // Violeta
  '#db2777', // Rosa
  '#0891b2', // Cian
  '#d97706', // Ámbar
  '#4f46e5', // Índigo
  '#16a34a', // Verde
  '#e11d48', // Carmesí
  '#0d9488', // Turquesa
  '#9333ea', // Púrpura
] as const;

export const INACTIVE_CREW_COLOR = '#94a3b8';

function hashCrewId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getCrewRangeColor(
  crewId: string,
  index?: number,
  isActive = true,
): string {
  if (!isActive) return INACTIVE_CREW_COLOR;
  if (typeof index === 'number' && index >= 0) {
    return CREW_ZONE_PALETTE[index % CREW_ZONE_PALETTE.length];
  }
  return CREW_ZONE_PALETTE[hashCrewId(crewId) % CREW_ZONE_PALETTE.length];
}
