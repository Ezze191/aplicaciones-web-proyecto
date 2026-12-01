jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class {},
}));

import { ConflictException, ForbiddenException } from '@nestjs/common';
import { CrewsService } from './crews.service';

describe('CrewsService - CRUD de Flotillas', () => {
  const adminUser = {
    id: 'admin-1',
    email: 'admin@torreon.gob.mx',
    firstName: 'Admin',
    lastName: 'General',
    phone: '8710000000',
    role: 'ROLE_ADMIN',
    roleLabel: 'Admin',
    permissions: ['*'],
    departmentId: null,
    departmentCode: null,
    departmentName: null,
    crewId: null,
    crewName: null,
  };

  const simasSupervisor = {
    ...adminUser,
    id: 'sup-sim-1',
    email: 'admin@simas.com.mx',
    role: 'ROLE_SUPERVISOR',
    departmentId: 'dept-sim',
    departmentCode: 'SIM',
    departmentName: 'SIMAS',
  };

  function buildService() {
    const dataSource = {
      query: jest.fn(),
      transaction: jest.fn(),
    };
    const crewsRepo = {
      findOne: jest.fn(),
    };
    const usersRepo = {
      findOne: jest.fn(),
    };
    const rolesRepo = {
      findOne: jest.fn(),
    };
    const departmentsRepo = {
      findOne: jest.fn(),
    };
    const notificationsService = {
      createInApp: jest.fn().mockResolvedValue(undefined),
    };

    const service = new CrewsService(
      dataSource as never,
      crewsRepo as never,
      usersRepo as never,
      rolesRepo as never,
      departmentsRepo as never,
      notificationsService as never,
    );

    return {
      service,
      dataSource,
      crewsRepo,
      usersRepo,
      rolesRepo,
      departmentsRepo,
    };
  }

  it('UPDATE: actualiza nombre, datos del responsable y polígono de una flotilla', async () => {
    const { service, dataSource, crewsRepo } = buildService();

    crewsRepo.findOne.mockResolvedValue({
      id: 'crew-1',
      name: 'Cuadrilla #01',
      departmentId: 'dept-sim',
      leaderUserId: 'leader-1',
      isActive: true,
    });

    const executedSql: string[] = [];
    const mockManager = {
      query: jest.fn((sql: string) => {
        executedSql.push(sql);
        return Promise.resolve([]);
      }),
    };
    dataSource.transaction.mockImplementation(
      (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
    );

    jest.spyOn(service, 'listCrews').mockResolvedValue([
      {
        id: 'crew-1',
        name: 'Cuadrilla #01 - Renovada',
        departmentId: 'dept-sim',
        departmentCode: 'SIM',
        departmentName: 'SIMAS',
        isActive: true,
        leader: {
          id: 'leader-1',
          firstName: 'Carlos',
          lastName: 'Actualizado',
          email: 'cuadrilla1@flotilla.simas.com.mx',
          phone: '8719998877',
        },
        workers: [],
        coverageCoordinates: [
          { lat: 25.53, lng: -103.45 },
          { lat: 25.53, lng: -103.4 },
          { lat: 25.56, lng: -103.4 },
        ],
        center: { lat: 25.54, lng: -103.42 },
        activeServices: 0,
        completedThisWeek: 2,
        avgResolutionHours: 4.5,
        loadStatus: 'baja',
        distanceKm: null,
        etaMinutes: null,
        coversIncident: false,
        isRecommended: true,
      },
    ]);

    const updated = await service.updateCrew(
      'crew-1',
      {
        name: 'Cuadrilla #01 - Renovada',
        leaderFirstName: 'Carlos',
        leaderLastName: 'Actualizado',
        leaderPhone: '8719998877',
        polygonCoordinates: [
          { lat: 25.53, lng: -103.45 },
          { lat: 25.53, lng: -103.4 },
          { lat: 25.56, lng: -103.4 },
        ],
      },
      simasSupervisor,
    );

    expect(updated.name).toBe('Cuadrilla #01 - Renovada');
    expect(updated.leader.firstName).toBe('Carlos');
    expect(executedSql.some((s) => s.includes('UPDATE field_crews'))).toBe(true);
    expect(executedSql.some((s) => s.includes('UPDATE users'))).toBe(true);
  });

  it('DELETE: bloquea eliminación si la flotilla tiene órdenes de trabajo activas', async () => {
    const { service, dataSource, crewsRepo } = buildService();

    crewsRepo.findOne.mockResolvedValue({
      id: 'crew-busy',
      name: 'Cuadrilla Ocupada',
      departmentId: 'dept-sim',
      leaderUserId: 'leader-1',
    });

    dataSource.query.mockResolvedValue([{ count: '2' }]);

    await expect(
      service.deleteCrew('crew-busy', simasSupervisor),
    ).rejects.toThrow(ConflictException);
  });

  it('DELETE: elimina la flotilla y libera trabajadores cuando no tiene órdenes activas', async () => {
    const { service, dataSource, crewsRepo } = buildService();

    crewsRepo.findOne.mockResolvedValue({
      id: 'crew-free',
      name: 'Cuadrilla Libre',
      departmentId: 'dept-sim',
      leaderUserId: 'leader-free',
    });

    dataSource.query.mockResolvedValue([{ count: '0' }]);

    const executedSql: string[] = [];
    const mockManager = {
      query: jest.fn((sql: string) => {
        executedSql.push(sql);
        return Promise.resolve([]);
      }),
    };
    dataSource.transaction.mockImplementation(
      (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
    );

    const res = await service.deleteCrew('crew-free', simasSupervisor);

    expect(res.deleted).toBe(true);
    expect(res.id).toBe('crew-free');
    expect(
      executedSql.some((s) => s.includes('UPDATE department_workers SET crew_id = NULL')),
    ).toBe(true);
    expect(
      executedSql.some((s) => s.includes('DELETE FROM field_crews WHERE id = $1')),
    ).toBe(true);
  });

  it('RBAC: impide que un supervisor edite o elimine flotillas de otra dependencia', async () => {
    const { service, crewsRepo } = buildService();

    crewsRepo.findOne.mockResolvedValue({
      id: 'crew-obp',
      name: 'Cuadrilla Bacheo',
      departmentId: 'dept-obp',
      leaderUserId: 'leader-obp',
    });

    await expect(
      service.updateCrew('crew-obp', { name: 'Hack' }, simasSupervisor),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.deleteCrew('crew-obp', simasSupervisor),
    ).rejects.toThrow(ForbiddenException);
  });
});
