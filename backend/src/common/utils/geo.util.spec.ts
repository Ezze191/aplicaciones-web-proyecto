import {
  estimateEtaMinutes,
  haversineDistanceMeters,
  isWithinTorreonJurisdiction,
  resolveColoniaForReport,
} from './geo.util';

describe('geo.util', () => {
  it('validates coordinates within Torreon bounds', () => {
    expect(isWithinTorreonJurisdiction(25.5428, -103.4068)).toBe(true);
    expect(isWithinTorreonJurisdiction(19.4326, -99.1332)).toBe(false);
  });

  it('computes realistic distance and ETA between two Torreon points', () => {
    const meters = haversineDistanceMeters(
      25.5428,
      -103.4068,
      25.5439,
      -103.4616,
    );
    expect(meters).toBeGreaterThan(5000);
    expect(meters).toBeLessThan(7000);
    expect(estimateEtaMinutes(meters / 1000)).toBeGreaterThanOrEqual(10);
  });

  describe('resolveColoniaForReport', () => {
    it('extracts explicit Col. / Residencial / Ejido prefixes', () => {
      expect(
        resolveColoniaForReport(
          'Av. Morelos y Calle Galeana, Col. Primero de Cobián Centro, Torreón, Coah.',
          25.5439,
          -103.4616,
        ),
      ).toBe('Primero de Cobián Centro');

      expect(
        resolveColoniaForReport(
          'Blvd. Independencia #1450 Ote., Col. Navarro, Torreón, Coah.',
          25.5592,
          -103.4321,
        ),
      ).toBe('Navarro');

      expect(
        resolveColoniaForReport(
          'Paseo de los Álamos #120, Residencial El Fresno, Torreón, Coah.',
        ),
      ).toBe('Residencial El Fresno');
    });

    it('extracts neighbourhood segment from comma-separated geocoded addresses', () => {
      expect(
        resolveColoniaForReport(
          'Calle Falcón #215, Cuarto de Cobián Centro, Torreón, Coah. (En esquina o crucero principal)',
        ),
      ).toBe('Cuarto de Cobián Centro');
    });

    it('falls back to nearest Torreon colonia centroid when address only has street or GPS label', () => {
      expect(
        resolveColoniaForReport(
          'Carretera Torreón-Matamoros (Frente a escuela, clínica o parque)',
          25.5345,
          -103.3185,
        ),
      ).toBe('Ejido El Águila (Zona UTT)');

      expect(
        resolveColoniaForReport(
          'Ubicación GPS (25.53160, -103.32194), Torreón, Coah. (Frente a comercio o negocio)',
          25.5316,
          -103.3219,
        ),
      ).toBe('Ejido El Águila (Zona UTT)');
    });
  });
});
