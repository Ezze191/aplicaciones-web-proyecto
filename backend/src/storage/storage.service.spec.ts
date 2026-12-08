jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('fs/promises', () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
  writeFile: jest.fn().mockResolvedValue(undefined),
  rename: jest.fn().mockResolvedValue(undefined),
}));

import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs/promises';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  const makeService = (cloudinaryUrl = '') => {
    const configService = {
      get: jest.fn((key: string, fallback?: string) => {
        if (key === 'CLOUDINARY_URL') return cloudinaryUrl;
        if (key === 'PORT') return '3000';
        return fallback;
      }),
    };
    return new StorageService(configService as never);
  };

  const makeFile = (
    overrides?: Partial<Express.Multer.File>,
  ): Express.Multer.File =>
    ({
      fieldname: 'file',
      originalname: 'evidencia.png',
      encoding: '7bit',
      mimetype: 'image/png',
      size: 1024,
      buffer: Buffer.from('fake-png-content'),
      ...overrides,
    }) as Express.Multer.File;

  beforeEach(() => jest.clearAllMocks());

  it('throws BadRequestException when file is missing, MIME is disallowed, or size exceeds 10MB', async () => {
    const service = makeService();

    await expect(
      service.uploadEvidence(undefined as never),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.uploadEvidence(makeFile({ mimetype: 'application/pdf' })),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.uploadEvidence(makeFile({ mimetype: 'text/html' })),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.uploadEvidence(makeFile({ size: 10 * 1024 * 1024 + 1 })),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores valid images locally under folio/stage or pendientes when Cloudinary is not configured', async () => {
    const service = makeService('cloudinary://demo:demo@demo');

    const withFolio = await service.uploadEvidence(
      makeFile({ mimetype: 'image/webp' }),
      'https://api.siu.torreon.mx',
      { folio: '../sim-2026-1001', stage: 'despues' },
    );

    expect(withFolio.provider).toBe('local');
    expect(withFolio.path).toMatch(
      /^reportes\/SIM-2026-1001\/despues\/evidencia_despues_.*\.webp$/,
    );
    expect(withFolio.url).toBe(
      `https://api.siu.torreon.mx/uploads/${withFolio.path}`,
    );
    expect(fs.mkdir).toHaveBeenCalled();
    expect(fs.writeFile).toHaveBeenCalled();

    const pending = await service.uploadEvidence(
      makeFile({ mimetype: 'image/jpeg' }),
    );
    expect(pending.path).toMatch(
      /^reportes\/pendientes\/evidencia_antes_.*\.jpg$/,
    );
    expect(pending.url).toContain('http://localhost:3000/uploads/');
  });

  it('moves pending local evidence to target folio folder and prevents path traversal', async () => {
    const service = makeService();

    const moved = await service.moveEvidenceToReportFolio(
      'http://localhost:3000/uploads/reportes/pendientes/evidencia_antes_123.webp',
      'SIM-2026-1009',
      'antes',
    );
    expect(moved).toBe(
      'http://localhost:3000/uploads/reportes/SIM-2026-1009/antes/evidencia_antes_123.webp',
    );
    expect(fs.rename).toHaveBeenCalledTimes(1);

    const traversal = await service.moveEvidenceToReportFolio(
      'http://localhost:3000/uploads/reportes/pendientes/../../etc/passwd',
      'SIM-2026-1009',
      'antes',
    );
    expect(traversal).toBe(
      'http://localhost:3000/uploads/reportes/pendientes/../../etc/passwd',
    );
    expect(fs.rename).toHaveBeenCalledTimes(1);

    const unchanged = await service.moveEvidenceToReportFolio(
      'http://localhost:3000/uploads/reportes/SIM-2026-0001/antes/img.png',
      'SIM-2026-1009',
    );
    expect(unchanged).toBe(
      'http://localhost:3000/uploads/reportes/SIM-2026-0001/antes/img.png',
    );
  });
});
