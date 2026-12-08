jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class {},
}));

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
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

  it('LIST & MY-CREW: lista flotillas con distancia, ETA, workers, recomendación y getMyCrew', async () => {
    const { service, dataSource } = buildService();

    dataSource.query
      .mockResolvedValueOnce([
        {
          id: 'crew-1',
          name: 'Cuadrilla Norte',
          department_id: 'dept-sim',
          department_code: 'SIM',
          department_name: 'SIMAS',
          is_active: true,
          leader_user_id: 'leader-1',
          leader_first_name: 'Roberto',
          leader_last_name: 'Méndez',
          leader_email: 'roberto@flotilla.simas.com.mx',
          leader_phone: '8711112233',
          coverage_geojson: JSON.stringify({
            type: 'Polygon',
            coordinates: [
              [
                [-103.45, 25.53],
                [-103.4, 25.53],
                [-103.4, 25.56],
                [-103.45, 25.56],
                [-103.45, 25.53],
              ],
            ],
          }),
          center_lat: 25.545,
          center_lng: -103.425,
          active_services: '5',
          completed_this_week: '3',
          avg_resolution_hours: '6.5',
          covers_incident: false,
        },
        {
          id: 'crew-2',
          name: 'Cuadrilla Centro',
          department_id: 'dept-sim',
          department_code: 'SIM',
          department_name: 'SIMAS',
          is_active: true,
          leader_user_id: 'leader-2',
          leader_first_name: 'Luis',
          leader_last_name: 'Díaz',
          leader_email: 'luis@flotilla.simas.com.mx',
          leader_phone: null,
          coverage_geojson: 'invalid-json',
          center_lat: 25.5428,
          center_lng: -103.4068,
          active_services: '1',
          completed_this_week: '4',
          avg_resolution_hours: null,
          covers_incident: true,
        },
        {
          id: 'crew-3',
          name: 'Cuadrilla Inactiva',
          department_id: 'dept-sim',
          department_code: 'SIM',
          department_name: 'SIMAS',
          is_active: false,
          leader_user_id: 'leader-3',
          leader_first_name: 'Ana',
          leader_last_name: 'Vega',
          leader_email: 'ana@flotilla.simas.com.mx',
          leader_phone: null,
          coverage_geojson: null,
          center_lat: null,
          center_lng: null,
          active_services: '2',
          completed_this_week: '0',
          avg_resolution_hours: '0',
          covers_incident: false,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'w-1',
          employee_code: 'SIM-EMP-001',
          first_name: 'Jorge',
          last_name: 'Mendoza',
          phone: '8710000001',
          position: 'Fontanero',
          crew_id: 'crew-2',
          crew_name: 'Cuadrilla Centro',
          department_id: 'dept-sim',
          department_code: 'SIM',
        },
        {
          id: 'w-ignore',
          employee_code: 'SIM-EMP-002',
          first_name: 'Sin',
          last_name: 'Crew',
          phone: null,
          position: 'Ayudante',
          crew_id: null,
          crew_name: null,
          department_id: 'dept-sim',
          department_code: 'SIM',
        },
      ]);

    const list = await service.listCrews(simasSupervisor, {
      lat: 25.5428,
      lng: -103.4068,
    });

    expect(list).toHaveLength(3);
    expect(list[0].loadStatus).toBe('alta');
    expect(list[0].distanceKm).not.toBeNull();
    expect(list[0].coverageCoordinates).toHaveLength(5);
    expect(list[1].loadStatus).toBe('baja');
    expect(list[1].isRecommended).toBe(true);
    expect(list[1].workers).toHaveLength(1);
    expect(list[2].loadStatus).toBe('normal');
    expect(list[2].coverageCoordinates).toEqual([]);

    // getMyCrew encuentra al líder y lanza NotFound si no existe
    jest.spyOn(service, 'listCrews').mockResolvedValueOnce(list);
    const mine = await service.getMyCrew({ ...simasSupervisor, id: 'leader-2' });
    expect(mine.id).toBe('crew-2');

    jest.spyOn(service, 'listCrews').mockResolvedValueOnce(list);
    await expect(
      service.getMyCrew({ ...simasSupervisor, id: 'no-leader' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('CREATE: crea flotilla con dominio @flotilla.* por dependencia y valida errores', async () => {
    const { service, dataSource, usersRepo, rolesRepo, departmentsRepo } =
      buildService();

    await expect(
      service.createCrew({} as never, adminUser),
    ).rejects.toThrow(BadRequestException);

    departmentsRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.createCrew({ departmentId: 'missing' } as never, adminUser),
    ).rejects.toThrow(NotFoundException);

    departmentsRepo.findOne.mockResolvedValue({
      id: 'dept-ola',
      code: 'OLA',
      name: 'La OLA',
    });

    await expect(
      service.createCrew(
        { departmentId: 'dept-ola', leaderUsername: 'x' } as never,
        adminUser,
      ),
    ).rejects.toThrow(BadRequestException);

    usersRepo.findOne.mockResolvedValueOnce({ id: 'already-1' });
    await expect(
      service.createCrew(
        {
          departmentId: 'dept-ola',
          leaderUsername: 'cuadrilla.ola',
        } as never,
        adminUser,
      ),
    ).rejects.toThrow(ConflictException);

    usersRepo.findOne.mockResolvedValueOnce(null);
    rolesRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.createCrew(
        {
          departmentId: 'dept-ola',
          leaderUsername: 'cuadrilla.ola',
        } as never,
        adminUser,
      ),
    ).rejects.toThrow(BadRequestException);

    usersRepo.findOne.mockResolvedValueOnce(null);
    rolesRepo.findOne.mockResolvedValueOnce({ id: 'role-crew', name: 'ROLE_CREW' });

    const txQueries: Array<{ sql: string; params: unknown[] }> = [];
    const mockManager = {
      query: jest.fn((sql: string, params: unknown[]) => {
        txQueries.push({ sql, params });
        if (sql.includes('INSERT INTO users')) return Promise.resolve([{ id: 'new-leader-1' }]);
        if (sql.includes('INSERT INTO field_crews')) return Promise.resolve([{ id: 'new-crew-1' }]);
        return Promise.resolve([]);
      }),
    };
    dataSource.transaction.mockImplementation(
      (cb: (m: typeof mockManager) => Promise<string>) => cb(mockManager),
    );

    jest.spyOn(service, 'listCrews').mockResolvedValueOnce([
      {
        id: 'new-crew-1',
        name: 'Cuadrilla OLA 1',
        departmentId: 'dept-ola',
        departmentCode: 'OLA',
        departmentName: 'La OLA',
        isActive: true,
        leader: {
          id: 'new-leader-1',
          firstName: 'Mario',
          lastName: 'Ríos',
          email: 'mario.rios@flotilla.laola.com.mx',
          phone: '8712223344',
        },
        workers: [{ id: 'w-1' } as never],
        coverageCoordinates: [],
        center: null,
        activeServices: 0,
        completedThisWeek: 0,
        avgResolutionHours: 0,
        loadStatus: 'baja',
        distanceKm: null,
        etaMinutes: null,
        coversIncident: false,
        isRecommended: true,
      },
    ]);

    const created = await service.createCrew(
      {
        name: 'Cuadrilla OLA 1',
        departmentId: 'dept-ola',
        leaderFirstName: 'Mario',
        leaderLastName: 'Ríos',
        leaderEmail: 'mario.rios@otro.com',
        leaderPassword: 'Password2026!',
        leaderPhone: '8712223344',
        workerIds: ['w-1'],
      },
      adminUser,
    );

    expect(created.id).toBe('new-crew-1');
    const userInsert = txQueries.find((q) => q.sql.includes('INSERT INTO users'));
    expect(userInsert?.params[0]).toBe('mario.rios@flotilla.laola.com.mx');
    expect(
      txQueries.some((q) => q.sql.includes('UPDATE department_workers')),
    ).toBe(true);
  });

  it('WORKERS & VALIDATION: lista trabajadores por departamento, asigna trabajadores y valida polígono', async () => {
    const { service, dataSource, crewsRepo } = buildService();

    dataSource.query.mockResolvedValueOnce([
      {
        id: 'w-1',
        employee_code: 'SIM-01',
        first_name: 'Pedro',
        last_name: 'Luna',
        phone: '8710000011',
        position: 'Técnico',
        crew_id: null,
        crew_name: null,
        department_id: 'dept-sim',
        department_code: 'SIM',
      },
    ]);

    const workers = await service.listDepartmentWorkers(simasSupervisor, 'dept-obp');
    expect(workers).toHaveLength(1);
    expect(workers[0].employeeCode).toBe('SIM-01');
    // Supervisor fuerza su propio departmentId ignorando dept-obp
    expect(dataSource.query.mock.calls[0][1]).toEqual(['dept-sim']);

    crewsRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.assignWorkersToCrew('missing', ['w-1'], simasSupervisor),
    ).rejects.toThrow(NotFoundException);

    crewsRepo.findOne.mockResolvedValueOnce({
      id: 'crew-obp',
      departmentId: 'dept-obp',
    });
    await expect(
      service.assignWorkersToCrew('crew-obp', ['w-1'], simasSupervisor),
    ).rejects.toThrow(ForbiddenException);

    crewsRepo.findOne.mockResolvedValueOnce({
      id: 'crew-1',
      departmentId: 'dept-sim',
    });
    const mockManager = { query: jest.fn().mockResolvedValue([]) };
    dataSource.transaction.mockImplementation(
      (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
    );
    jest.spyOn(service, 'listCrews').mockResolvedValueOnce([
      {
        id: 'crew-1',
        name: 'Cuadrilla #01',
        departmentId: 'dept-sim',
        departmentCode: 'SIM',
        departmentName: 'SIMAS',
        isActive: true,
        leader: {
          id: 'leader-1',
          firstName: 'Carlos',
          lastName: 'Pérez',
          email: 'carlos@flotilla.simas.com.mx',
          phone: null,
        },
        workers: [{ id: 'w-1' } as never],
        coverageCoordinates: [],
        center: null,
        activeServices: 0,
        completedThisWeek: 0,
        avgResolutionHours: 0,
        loadStatus: 'baja',
        distanceKm: null,
        etaMinutes: null,
        coversIncident: false,
        isRecommended: true,
      },
    ]);

    const assigned = await service.assignWorkersToCrew(
      'crew-1',
      ['w-1'],
      simasSupervisor,
    );
    expect(assigned.workers).toHaveLength(1);

    // updateCrew con contraseña, isActive, workerIds y errores 404
    crewsRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.updateCrew('missing', { name: 'X' }, adminUser),
    ).rejects.toThrow(NotFoundException);

    crewsRepo.findOne.mockResolvedValueOnce({
      id: 'crew-1',
      departmentId: 'dept-sim',
      leaderUserId: 'leader-1',
    });
    dataSource.transaction.mockImplementation(
      (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
    );
    jest.spyOn(service, 'listCrews').mockResolvedValueOnce([]);
    await expect(
      service.updateCrew(
        'crew-1',
        {
          isActive: false,
          leaderPassword: 'NewPassword2026!',
          workerIds: ['w-1'],
        },
        adminUser,
      ),
    ).rejects.toThrow(NotFoundException);

    crewsRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.deleteCrew('missing', adminUser)).rejects.toThrow(
      NotFoundException,
    );
  });
});
