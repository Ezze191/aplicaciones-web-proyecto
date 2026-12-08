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
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import { WorkOrdersController } from './work-orders.controller';
import { WorkOrdersService } from './work-orders.service';

describe('WorkOrdersController', () => {
  const mockService = {
    listMyWorkOrders: jest.fn(),
    startWorkOrder: jest.fn(),
    resolveWorkOrder: jest.fn(),
  } as unknown as WorkOrdersService;

  const controller = new WorkOrdersController(mockService);
  const reflector = new Reflector();

  const crewUser: AuthenticatedUser = {
    id: 'crew-1',
    email: 'operador@flotilla.simas.com.mx',
    role: 'ROLE_CREW',
    departmentId: 'dept-1',
  };

  beforeEach(() => jest.clearAllMocks());

  it('delegates listMine, start and resolve to WorkOrdersService', async () => {
    (mockService.listMyWorkOrders as jest.Mock).mockResolvedValue([]);
    (mockService.startWorkOrder as jest.Mock).mockResolvedValue({
      reportStatus: 'EN_PROCESO',
    });
    (mockService.resolveWorkOrder as jest.Mock).mockResolvedValue({
      reportStatus: 'RESUELTO',
    });

    await expect(
      controller.listMine(crewUser, '25.54', '-103.40', 'urgencia'),
    ).resolves.toEqual([]);
    expect(mockService.listMyWorkOrders).toHaveBeenCalledWith(crewUser, {
      lat: 25.54,
      lng: -103.4,
      sort: 'urgencia',
    });

    await expect(
      controller.start('wo-1', { notes: 'En sitio' }, crewUser),
    ).resolves.toEqual({ reportStatus: 'EN_PROCESO' });

    await expect(
      controller.resolve(
        'wo-1',
        {
          imageUrl: '/uploads/despues.webp',
          lat: 25.54,
          lng: -103.4,
          captureSource: 'CAMERA',
        },
        crewUser,
      ),
    ).resolves.toEqual({ reportStatus: 'RESUELTO' });
  });

  it('protects all endpoints with ROLE_CREW and ROLE_ADMIN metadata', () => {
    for (const method of ['listMine', 'start', 'resolve'] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(
        WorkOrdersController.prototype,
        method,
      );
      const roles = reflector.get<string[]>(
        ROLES_KEY,
        descriptor?.value as (...args: unknown[]) => unknown,
      );
      expect(roles).toEqual(['ROLE_CREW', 'ROLE_ADMIN']);
    }
  });
});
