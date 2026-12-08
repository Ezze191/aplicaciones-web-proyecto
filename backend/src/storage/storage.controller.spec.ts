jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';

describe('StorageController', () => {
  const mockStorageService = {
    uploadEvidence: jest.fn(),
  } as unknown as StorageService;

  const controller = new StorageController(mockStorageService);
  const reflector = new Reflector();

  beforeEach(() => jest.clearAllMocks());

  it('resolves forwarded origin, normalizes stage and delegates upload', async () => {
    (mockStorageService.uploadEvidence as jest.Mock).mockResolvedValue({
      url: 'https://siu.mx/uploads/ev.png',
      provider: 'local',
    });

    const req = {
      protocol: 'http',
      get: jest.fn((header: string) => {
        if (header === 'x-forwarded-proto') return 'https, http';
        if (header === 'x-forwarded-host') return 'siu.mx';
        return undefined;
      }),
    };

    const file = { originalname: 'foto.png' } as Express.Multer.File;
    const result = await controller.uploadEvidence(file, req as never, {
      folio: 'SIM-2026-1001',
      stage: 'DESPUES',
    });

    expect(result).toEqual({
      url: 'https://siu.mx/uploads/ev.png',
      provider: 'local',
    });
    expect(mockStorageService.uploadEvidence).toHaveBeenCalledWith(
      file,
      'https://siu.mx',
      { folio: 'SIM-2026-1001', stage: 'despues' },
    );
  });

  it('marks uploadEvidence as @Public()', () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      StorageController.prototype,
      'uploadEvidence',
    );
    expect(
      reflector.get<boolean>(
        IS_PUBLIC_KEY,
        descriptor?.value as (...args: unknown[]) => unknown,
      ),
    ).toBe(true);
  });
});
