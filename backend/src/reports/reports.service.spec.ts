jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class {},
}));

import { ConflictException } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportStatusEnum, RiskLevel } from './entities/incident-report.entity';

describe('ReportsService - Like al crear y bloqueo de segundo like propio', () => {
  const creatorUser = {
    id: 'citizen-author-1',
    email: 'autor@correo.com',
    firstName: 'César',
    lastName: 'Autor',
    phone: '8710000001',
    role: 'ROLE_CITIZEN',
    roleLabel: 'Ciudadano',
    permissions: ['reports:create', 'reports:read', 'reports:upvote'],
    departmentId: null,
    departmentCode: null,
    departmentName: null,
    crewId: null,
    crewName: null,
  };

  const neighborUser = {
    ...creatorUser,
    id: 'citizen-neighbor-2',
    email: 'vecino@correo.com',
    firstName: 'Vecino',
  };

  function buildService(overrides?: {
    reportsRepo?: Record<string, jest.Mock>;
    upvotesRepo?: Record<string, jest.Mock>;
    dataSource?: Record<string, jest.Mock>;
  }) {
    const dataSource = {
      query: jest.fn(),
      transaction: jest.fn(),
      ...overrides?.dataSource,
    };
    const reportsRepo = {
      findOne: jest.fn(),
      ...overrides?.reportsRepo,
    };
    const categoriesRepo = {
      findOne: jest.fn(),
    };
    const departmentsRepo = {};
    const historyRepo = { find: jest.fn() };
    const upvotesRepo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve(v)),
      ...overrides?.upvotesRepo,
    };
    const evidencesRepo = { find: jest.fn() };
    const crewsRepo = { findOne: jest.fn() };
    const usersRepo = {};
    const notificationsService = {
      createInApp: jest.fn().mockResolvedValue(undefined),
      sendEventEmail: jest.fn().mockResolvedValue(undefined),
    };
    const storageService = {
      moveEvidenceToReportFolio: jest
        .fn()
        .mockResolvedValue('/uploads/evidences/SIM-2026-0001/antes.webp'),
    };

    const service = new ReportsService(
      dataSource as never,
      reportsRepo as never,
      categoriesRepo as never,
      departmentsRepo as never,
      historyRepo as never,
      upvotesRepo as never,
      evidencesRepo as never,
      crewsRepo as never,
      usersRepo as never,
      notificationsService as never,
      storageService as never,
    );

    return {
      service,
      dataSource,
      reportsRepo,
      categoriesRepo,
      upvotesRepo,
      notificationsService,
    };
  }

  it('registra automáticamente el like inicial (+1) del creador al crear un reporte', async () => {
    const { service, dataSource, categoriesRepo } = buildService();

    categoriesRepo.findOne.mockResolvedValue({
      id: 'cat-1',
      name: 'Fuga de Agua Potable',
      priorityWeight: 4,
      department: {
        id: 'dept-sim',
        code: 'SIM',
        name: 'SIMAS',
        defaultSlaHours: 24,
      },
    });

    const managerQueries: Array<{ sql: string; params: unknown[] }> = [];
    const mockManager = {
      query: jest.fn((sql: string, params: unknown[]) => {
        managerQueries.push({ sql, params });
        if (sql.includes('INSERT INTO incident_reports')) {
          return Promise.resolve([{ id: 'rep-created-1' }]);
        }
        return Promise.resolve([]);
      }),
    };

    dataSource.transaction.mockImplementation(
      (cb: (m: typeof mockManager) => Promise<string>) => cb(mockManager),
    );

    dataSource.query.mockImplementation((sql: string) => {
      if (sql.includes('COUNT(*) AS count')) {
        return Promise.resolve([{ count: '0' }]);
      }
      if (sql.includes('LOWER(TRIM(ir.description))')) {
        return Promise.resolve([]);
      }
      if (sql.includes('MAX(CAST')) {
        return Promise.resolve([{ max_seq: '0' }]);
      }
      if (sql.includes('SELECT report_id FROM citizen_upvotes')) {
        return Promise.resolve([{ report_id: 'rep-created-1' }]);
      }
      if (sql.includes('WHERE ir.id = $1')) {
        return Promise.resolve([
          {
            id: 'rep-created-1',
            folio: 'SIM-2026-0001',
            citizen_id: creatorUser.id,
            department_id: 'dept-sim',
            department_code: 'SIM',
            department_name: 'SIMAS',
            department_color: '#0284C7',
            department_sla_hours: 24,
            category_id: 'cat-1',
            category_name: 'Fuga de Agua Potable',
            category_weight: 4,
            risk_level: 'ALTO' as RiskLevel,
            current_status: 'REGISTRADO' as ReportStatusEnum,
            address_reference: 'Av. Juárez #100, Col. Centro, Torreón, Coah.',
            description: 'Fuga activa en banqueta',
            upvotes_count: 1,
            master_report_id: null,
            created_at: new Date(),
            resolved_at: null,
            lat: 25.5428,
            lng: -103.4068,
            distance_meters: null,
            assigned_crew_id: null,
            assigned_crew_name: null,
            work_order_id: null,
            work_order_folio: null,
            work_order_status: null,
            work_order_notes: null,
            before_image_url: '/uploads/evidences/SIM-2026-0001/antes.webp',
            after_image_url: null,
          },
        ]);
      }
      return Promise.resolve([]);
    });

    const created = await service.createReport(
      {
        categoryId: 'cat-1',
        lat: 25.5428,
        lng: -103.4068,
        addressReference: 'Av. Juárez #100, Col. Centro, Torreón, Coah.',
        description: 'Fuga activa en banqueta',
        imageUrl: '/uploads/temp/foto.webp',
      },
      creatorUser,
      '127.0.0.1',
    );

    expect(created.upvotesCount).toBe(1);
    expect(created.citizenId).toBe(creatorUser.id);
    expect(created.isOwnReport).toBe(true);
    expect(created.hasUserUpvoted).toBe(true);

    const upvoteInsert = managerQueries.find((q) =>
      q.sql.includes('INSERT INTO citizen_upvotes'),
    );
    expect(upvoteInsert).toBeDefined();
    expect(upvoteInsert?.params).toEqual([
      'rep-created-1',
      creatorUser.id,
      '127.0.0.1',
    ]);
  });

  it('bloquea el segundo like propio cuando el autor intenta votar en su propio reporte', async () => {
    const { service, reportsRepo, upvotesRepo } = buildService();

    reportsRepo.findOne.mockResolvedValue({
      id: 'rep-own-1',
      folio: 'SIM-2026-0001',
      citizenId: creatorUser.id,
      departmentId: 'dept-sim',
      currentStatus: 'REGISTRADO',
      upvotesCount: 1,
      addressReference: 'Col. Centro',
    });

    await expect(
      service.upvoteReport(
        'rep-own-1',
        { deviceId: creatorUser.id },
        creatorUser,
        '127.0.0.1',
      ),
    ).rejects.toThrow(ConflictException);

    expect(upvotesRepo.save).not.toHaveBeenCalled();
  });

  it('permite like de otro ciudadano pero bloquea su segundo intento en el mismo reporte', async () => {
    const { service, reportsRepo, upvotesRepo } = buildService();

    reportsRepo.findOne
      .mockResolvedValueOnce({
        id: 'rep-own-1',
        folio: 'SIM-2026-0001',
        citizenId: creatorUser.id,
        departmentId: 'dept-sim',
        currentStatus: 'REGISTRADO',
        upvotesCount: 1,
        addressReference: 'Col. Centro',
      })
      .mockResolvedValueOnce({
        id: 'rep-own-1',
        folio: 'SIM-2026-0001',
        citizenId: creatorUser.id,
        departmentId: 'dept-sim',
        currentStatus: 'REGISTRADO',
        upvotesCount: 2,
        addressReference: 'Col. Centro',
      });

    upvotesRepo.findOne.mockResolvedValueOnce(null);

    const firstVote = await service.upvoteReport(
      'rep-own-1',
      { deviceId: neighborUser.id },
      neighborUser,
      '127.0.0.2',
    );

    expect(firstVote.upvotesCount).toBe(2);
    expect(upvotesRepo.save).toHaveBeenCalledTimes(1);

    // Segundo intento del mismo vecino
    reportsRepo.findOne.mockResolvedValueOnce({
      id: 'rep-own-1',
      folio: 'SIM-2026-0001',
      citizenId: creatorUser.id,
      departmentId: 'dept-sim',
      currentStatus: 'REGISTRADO',
      upvotesCount: 2,
      addressReference: 'Col. Centro',
    });
    upvotesRepo.findOne.mockResolvedValueOnce({
      id: 'upv-2',
      reportId: 'rep-own-1',
      deviceOrUserId: neighborUser.id,
    });

    await expect(
      service.upvoteReport(
        'rep-own-1',
        { deviceId: neighborUser.id },
        neighborUser,
        '127.0.0.2',
      ),
    ).rejects.toThrow(ConflictException);
  });
});
