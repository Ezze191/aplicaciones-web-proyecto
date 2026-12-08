jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/jwt', () => ({
  JwtService: class {},
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('resend', () => ({
  Resend: class {},
}));

import { Reflector } from '@nestjs/core';
import { type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import { CrewsController } from './crews.controller';
import { CrewsService } from './crews.service';

describe('CrewsController', () => {
  const mockService = {
    listCrews: jest.fn(),
    listDepartmentWorkers: jest.fn(),
    getMyCrew: jest.fn(),
    createCrew: jest.fn(),
    assignWorkersToCrew: jest.fn(),
    updateCrew: jest.fn(),
    deleteCrew: jest.fn(),
  } as unknown as CrewsService;

  const controller = new CrewsController(mockService);
  const reflector = new Reflector();

  const supervisor: AuthenticatedUser = {
    id: 'sup-1',
    email: 'admin@simas.com.mx',
    role: 'ROLE_SUPERVISOR',
    departmentId: 'dept-sim',
  };

  beforeEach(() => jest.clearAllMocks());

  it('delegates all crew management endpoints and parses lat/lng query params', async () => {
    (mockService.listCrews as jest.Mock).mockResolvedValue([]);
    (mockService.listDepartmentWorkers as jest.Mock).mockResolvedValue([]);
    (mockService.getMyCrew as jest.Mock).mockResolvedValue({ id: 'crew-1' });
    (mockService.createCrew as jest.Mock).mockResolvedValue({ id: 'crew-2' });
    (mockService.assignWorkersToCrew as jest.Mock).mockResolvedValue({ ok: true });
    (mockService.updateCrew as jest.Mock).mockResolvedValue({ id: 'crew-2' });
    (mockService.deleteCrew as jest.Mock).mockResolvedValue({ deleted: true });

    await controller.list(supervisor, 'dept-sim', '25.54', '-103.40');
    expect(mockService.listCrews).toHaveBeenCalledWith(supervisor, {
      departmentId: 'dept-sim',
      lat: 25.54,
      lng: -103.4,
    });

    await controller.listWorkers(supervisor, 'dept-sim');
    await controller.getMyCrew(supervisor);
    await controller.create({} as never, supervisor);
    await controller.assignWorkers('crew-1', { workerIds: ['w-1'] }, supervisor);
    expect(mockService.assignWorkersToCrew).toHaveBeenCalledWith(
      'crew-1',
      ['w-1'],
      supervisor,
    );
    await controller.update('crew-1', { name: 'Nueva' }, supervisor);
    await controller.remove('crew-1', supervisor);
  });

  it('declares expected @Roles() metadata on each endpoint', () => {
    const getRoles = (method: keyof CrewsController) => {
      const descriptor = Object.getOwnPropertyDescriptor(
        CrewsController.prototype,
        method,
      );
      return reflector.get<string[]>(
        ROLES_KEY,
        descriptor?.value as (...args: unknown[]) => unknown,
      );
    };

    expect(getRoles('list')).toEqual([
      'ROLE_ADMIN',
      'ROLE_SUPERVISOR',
      'ROLE_CREW',
    ]);
    expect(getRoles('getMyCrew')).toEqual(['ROLE_CREW']);
    expect(getRoles('listWorkers')).toEqual(['ROLE_ADMIN', 'ROLE_SUPERVISOR']);
    expect(getRoles('create')).toEqual(['ROLE_ADMIN', 'ROLE_SUPERVISOR']);
    expect(getRoles('assignWorkers')).toEqual(['ROLE_ADMIN', 'ROLE_SUPERVISOR']);
    expect(getRoles('update')).toEqual(['ROLE_ADMIN', 'ROLE_SUPERVISOR']);
    expect(getRoles('remove')).toEqual(['ROLE_ADMIN', 'ROLE_SUPERVISOR']);
  });
});
