jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/jwt', () => ({
  JwtService: class {},
}));

import { Reflector } from '@nestjs/core';
import { type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsController', () => {
  const mockService = {
    getDashboard: jest.fn(),
    getColoniasByDepartment: jest.fn(),
  } as unknown as AnalyticsService;

  const controller = new AnalyticsController(mockService);
  const reflector = new Reflector();

  const supervisor: AuthenticatedUser = {
    id: 'sup-1',
    email: 'admin@simas.com.mx',
    role: 'ROLE_SUPERVISOR',
    departmentId: 'dept-sim',
  };

  beforeEach(() => jest.clearAllMocks());

  it('delegates getDashboard and getColoniasByDepartment with filters', async () => {
    (mockService.getDashboard as jest.Mock).mockResolvedValue({ total: 10 });
    (mockService.getColoniasByDepartment as jest.Mock).mockResolvedValue([]);

    await expect(
      controller.getDashboard(
        supervisor,
        'dept-sim',
        '2026-11-01',
        '2026-11-30',
      ),
    ).resolves.toEqual({ total: 10 });
    expect(mockService.getDashboard).toHaveBeenCalledWith(supervisor, {
      departmentId: 'dept-sim',
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
    });

    await expect(
      controller.getColoniasByDepartment(
        supervisor,
        'dept-sim',
        '2026-11-01',
        '2026-11-30',
      ),
    ).resolves.toEqual([]);
  });

  it('restricts analytics endpoints to ROLE_ADMIN and ROLE_SUPERVISOR', () => {
    for (const method of ['getDashboard', 'getColoniasByDepartment'] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(
        AnalyticsController.prototype,
        method,
      );
      expect(
        reflector.get<string[]>(
          ROLES_KEY,
          descriptor?.value as (...args: unknown[]) => unknown,
        ),
      ).toEqual(['ROLE_ADMIN', 'ROLE_SUPERVISOR']);
    }
  });
});
