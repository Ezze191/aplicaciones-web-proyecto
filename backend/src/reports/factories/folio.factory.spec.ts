import { FolioFactory } from './folio.factory';

describe('FolioFactory', () => {
  it('generates first sequential incident folio (<CODE>-<YEAR>-1001) when none exist', async () => {
    const year = new Date().getFullYear();
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]),
    };

    const folio = await FolioFactory.generateIncidentFolio(
      dataSource as never,
      'sim',
    );
    expect(folio).toBe(`SIM-${year}-1001`);
  });

  it('increments sequence from highest existing folio and pads short department codes', async () => {
    const year = new Date().getFullYear();
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([
          { folio: `OB-${year}-1004` },
          { folio: `OB-${year}-1002` },
        ])
        .mockResolvedValueOnce([]),
    };

    const folio = await FolioFactory.generateIncidentFolio(
      dataSource as never,
      'ob',
    );
    expect(folio).toBe(`OBX-${year}-1005`);
  });

  it('uses fallback random sequence when candidate folio already exists', async () => {
    const year = new Date().getFullYear();
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ folio: `OLA-${year}-1001` }])
        .mockResolvedValueOnce([{ id: 'existing-id' }]),
    };

    const folio = await FolioFactory.generateIncidentFolio(
      dataSource as never,
      'ola',
    );
    expect(folio).toMatch(new RegExp(`^OLA-${year}-\\d{4,6}$`));
    expect(folio).not.toBe(`OLA-${year}-1002`);
  });

  it('generates work order folio with OT-<CODE>-<YEAR>- prefix', async () => {
    const year = new Date().getFullYear();
    const dataSource = {
      query: jest.fn().mockResolvedValueOnce([{ count: '14' }]),
    };

    const orderFolio = await FolioFactory.generateWorkOrderFolio(
      dataSource as never,
      'sim',
    );
    expect(orderFolio).toMatch(new RegExp(`^OT-SIM-${year}-015\\d{2}$`));
  });
});
