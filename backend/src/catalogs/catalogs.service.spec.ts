jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

import { CatalogsService, TORREON_COLONIAS } from './catalogs.service';

describe('CatalogsService', () => {
  const departmentsRepo = { find: jest.fn() };
  const categoriesRepo = { find: jest.fn() };
  const service = new CatalogsService(
    departmentsRepo as never,
    categoriesRepo as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lists departments ordered by name with categories relation', async () => {
    const expected = [{ id: 'd-1', code: 'SIM', name: 'SIMAS' }];
    departmentsRepo.find.mockResolvedValue(expected);

    await expect(service.getDepartments()).resolves.toEqual(expected);
    expect(departmentsRepo.find).toHaveBeenCalledWith({
      relations: { categories: true },
      order: { name: 'ASC' },
    });
  });

  it('lists categories optionally filtered by departmentId', async () => {
    categoriesRepo.find.mockResolvedValue([]);

    await service.getCategories();
    expect(categoriesRepo.find).toHaveBeenCalledWith({
      where: {},
      relations: { department: true },
      order: { priorityWeight: 'DESC', name: 'ASC' },
    });

    await service.getCategories('dept-sim');
    expect(categoriesRepo.find).toHaveBeenCalledWith({
      where: { departmentId: 'dept-sim' },
      relations: { department: true },
      order: { priorityWeight: 'DESC', name: 'ASC' },
    });
  });

  it('returns the official list of Torreon colonias', () => {
    const colonias = service.getColonias();
    expect(colonias).toBe(TORREON_COLONIAS);
    expect(colonias).toContain('Centro');
    expect(colonias.length).toBeGreaterThanOrEqual(15);
  });
});
