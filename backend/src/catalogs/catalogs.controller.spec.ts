jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { CatalogsController } from './catalogs.controller';
import { CatalogsService } from './catalogs.service';

describe('CatalogsController', () => {
  const mockService = {
    getDepartments: jest.fn(),
    getCategories: jest.fn(),
    getColonias: jest.fn(),
  } as unknown as CatalogsService;

  const controller = new CatalogsController(mockService);
  const reflector = new Reflector();

  beforeEach(() => jest.clearAllMocks());

  it('delegates getDepartments, getCategories and getColonias', async () => {
    (mockService.getDepartments as jest.Mock).mockResolvedValue([{ code: 'SIM' }]);
    (mockService.getCategories as jest.Mock).mockResolvedValue([{ id: 'cat-1' }]);
    (mockService.getColonias as jest.Mock).mockReturnValue(['Centro']);

    await expect(controller.getDepartments()).resolves.toEqual([{ code: 'SIM' }]);
    await expect(controller.getCategories('dept-1')).resolves.toEqual([
      { id: 'cat-1' },
    ]);
    expect(mockService.getCategories).toHaveBeenCalledWith('dept-1');
    expect(controller.getColonias()).toEqual(['Centro']);
  });

  it('marks CatalogsController class as @Public()', () => {
    expect(reflector.get<boolean>(IS_PUBLIC_KEY, CatalogsController)).toBe(
      true,
    );
  });
});
