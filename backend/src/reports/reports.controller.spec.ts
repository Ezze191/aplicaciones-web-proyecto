jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class {},
}));

import { Reflector } from '@nestjs/core';
import { type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

describe('ReportsController', () => {
  const mockService = {
    checkDuplicates: jest.fn(),
    createReport: jest.fn(),
    listReports: jest.fn(),
    listMyReports: jest.fn(),
    getByFolio: jest.fn(),
    upvoteReport: jest.fn(),
    assignCrew: jest.fn(),
    rejectReport: jest.fn(),
    updateStatus: jest.fn(),
    toggleResolvedReportVisibility: jest.fn(),
  } as unknown as ReportsService;

  const controller = new ReportsController(mockService);
  const reflector = new Reflector();

  const citizen: AuthenticatedUser = {
    id: 'cit-1',
    email: 'ciudadano@correo.com',
    role: 'ROLE_CITIZEN',
    departmentId: null,
  };
  const supervisor: AuthenticatedUser = {
    id: 'sup-1',
    email: 'admin@simas.com.mx',
    role: 'ROLE_SUPERVISOR',
    departmentId: 'dept-sim',
  };

  beforeEach(() => jest.clearAllMocks());

  it('extracts client IP from x-forwarded-for or req.ip and delegates all endpoints', async () => {
    (mockService.checkDuplicates as jest.Mock).mockResolvedValue({
      hasDuplicates: false,
      duplicates: [],
    });
    (mockService.createReport as jest.Mock).mockResolvedValue({
      folio: 'SIM-2026-1001',
    });
    (mockService.listReports as jest.Mock).mockResolvedValue([]);
    (mockService.listMyReports as jest.Mock).mockResolvedValue([]);
    (mockService.getByFolio as jest.Mock).mockResolvedValue({
      folio: 'SIM-2026-1001',
    });
    (mockService.upvoteReport as jest.Mock).mockResolvedValue({
      upvotesCount: 2,
    });
    (mockService.assignCrew as jest.Mock).mockResolvedValue({ ok: true });
    (mockService.rejectReport as jest.Mock).mockResolvedValue({ ok: true });
    (mockService.updateStatus as jest.Mock).mockResolvedValue({ ok: true });
    (mockService.toggleResolvedReportVisibility as jest.Mock).mockResolvedValue({
      isHidden: true,
    });

    const req = {
      headers: { 'x-forwarded-for': ' 187.190.10.5 , 10.0.0.1 ' },
      ip: '127.0.0.1',
    };

    await controller.checkDuplicates(
      { categoryId: 'cat-1', lat: 25.54, lng: -103.4 },
      citizen,
    );
    await controller.create(
      {
        categoryId: 'cat-1',
        lat: 25.54,
        lng: -103.4,
        addressReference: 'Centro',
        description: 'Fuga',
        imageUrl: '/uploads/a.png',
      },
      req as never,
      citizen,
    );
    expect(mockService.createReport).toHaveBeenCalledWith(
      expect.any(Object),
      citizen,
      '187.190.10.5',
    );

    await controller.list({}, citizen);
    await controller.listMine(citizen);
    await controller.getByFolio('SIM-2026-1001', citizen);
    await controller.upvote('rep-1', { deviceId: 'dev-1' }, req as never, citizen);
    expect(mockService.upvoteReport).toHaveBeenCalledWith(
      'rep-1',
      { deviceId: 'dev-1' },
      citizen,
      '187.190.10.5',
    );

    await controller.assign('rep-1', { crewId: 'crew-1' }, supervisor);
    await controller.reject('rep-1', { reason: 'Fuera de jurisdicción' }, supervisor);
    await controller.updateStatus('rep-1', { status: 'VALIDADO' }, supervisor);
    await controller.toggleVisibility('rep-1', { isHidden: true }, supervisor);
    expect(mockService.toggleResolvedReportVisibility).toHaveBeenCalledWith(
      'rep-1',
      { isHidden: true },
      supervisor,
    );
  });

  it('declares @Public() and @Roles() metadata accurately', () => {
    const getMeta = <T>(method: keyof ReportsController, key: string) => {
      const descriptor = Object.getOwnPropertyDescriptor(
        ReportsController.prototype,
        method,
      );
      return reflector.get<T>(
        key,
        descriptor?.value as (...args: unknown[]) => unknown,
      );
    };

    expect(getMeta<boolean>('checkDuplicates', IS_PUBLIC_KEY)).toBe(true);
    expect(getMeta<boolean>('create', IS_PUBLIC_KEY)).toBe(true);
    expect(getMeta<boolean>('list', IS_PUBLIC_KEY)).toBe(true);
    expect(getMeta<boolean>('getByFolio', IS_PUBLIC_KEY)).toBe(true);
    expect(getMeta<boolean>('upvote', IS_PUBLIC_KEY)).toBe(true);
    expect(getMeta<boolean>('listMine', IS_PUBLIC_KEY)).toBeUndefined();
    expect(getMeta<string[]>('assign', ROLES_KEY)).toEqual([
      'ROLE_ADMIN',
      'ROLE_SUPERVISOR',
    ]);
    expect(getMeta<string[]>('reject', ROLES_KEY)).toEqual([
      'ROLE_ADMIN',
      'ROLE_SUPERVISOR',
    ]);
    expect(getMeta<string[]>('updateStatus', ROLES_KEY)).toEqual([
      'ROLE_ADMIN',
      'ROLE_SUPERVISOR',
    ]);
    expect(getMeta<string[]>('toggleVisibility', ROLES_KEY)).toEqual([
      'ROLE_ADMIN',
      'ROLE_SUPERVISOR',
    ]);
  });
});
