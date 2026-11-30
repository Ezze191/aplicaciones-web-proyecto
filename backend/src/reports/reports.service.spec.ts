jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class {},
}));

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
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

  describe('Ocultar reporte resuelto sin eliminarlo', () => {
    const adminUser = {
      ...creatorUser,
      id: 'admin-1',
      email: 'admin@torreon.gob.mx',
      role: 'ROLE_ADMIN',
      roleLabel: 'Admin',
      permissions: ['*'],
    };

    const supervisorSimas = {
      ...creatorUser,
      id: 'sup-sim-1',
      email: 'supervisor.simas@torreon.gob.mx',
      role: 'ROLE_SUPERVISOR',
      roleLabel: 'Supervisor',
      departmentId: 'dept-sim',
      departmentCode: 'SIM',
    };

    it('oculta un reporte RESUELTO actualizando is_hidden sin eliminar el registro', async () => {
      const { service, reportsRepo, dataSource } = buildService();

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-res-1',
        folio: 'SIM-2026-0099',
        departmentId: 'dept-sim',
        currentStatus: 'RESUELTO' as ReportStatusEnum,
      });

      const executedQueries: Array<{ sql: string; params: unknown[] }> = [];
      dataSource.transaction.mockImplementation(async (cb) =>
        cb({
          query: jest.fn((sql: string, params: unknown[]) => {
            executedQueries.push({ sql, params });
            return Promise.resolve([]);
          }),
        }),
      );

      dataSource.query
        .mockResolvedValueOnce([
          {
            id: 'rep-res-1',
            folio: 'SIM-2026-0099',
            citizen_id: creatorUser.id,
            department_id: 'dept-sim',
            department_code: 'SIM',
            department_name: 'SIMAS',
            department_color: '#0284C7',
            department_sla_hours: 24,
            category_id: 'cat-1',
            category_name: 'Fuga de Agua Potable',
            category_weight: 4,
            risk_level: 'MEDIO' as RiskLevel,
            current_status: 'RESUELTO' as ReportStatusEnum,
            address_reference: 'Col. Navarro',
            description: 'Fuga reparada',
            upvotes_count: 3,
            master_report_id: null,
            is_hidden: true,
            hidden_at: new Date('2026-11-30T12:00:00Z'),
            created_at: new Date('2026-11-29T10:00:00Z'),
            resolved_at: new Date('2026-11-29T15:00:00Z'),
            lat: 25.54,
            lng: -103.4,
            distance_meters: null,
            assigned_crew_id: 'crew-1',
            assigned_crew_name: 'Cuadrilla 04',
            work_order_id: 'wo-1',
            work_order_folio: 'OT-SIM-001',
            work_order_status: 'FINALIZADA',
            work_order_notes: 'Sellado completo',
            before_image_url: null,
            after_image_url: null,
          },
        ])
        .mockResolvedValueOnce([]);

      const result = await service.toggleResolvedReportVisibility(
        'rep-res-1',
        { isHidden: true },
        adminUser,
      );

      expect(result.isHidden).toBe(true);
      expect(result.currentStatus).toBe('RESUELTO');
      expect(
        executedQueries.some((q) => q.sql.includes('DELETE FROM')),
      ).toBe(false);
      expect(
        executedQueries.some(
          (q) =>
            q.sql.includes('UPDATE incident_reports') &&
            q.sql.includes('SET is_hidden = $1'),
        ),
      ).toBe(true);
    });

    it('rechaza ocultar un reporte que aún no está RESUELTO', async () => {
      const { service, reportsRepo } = buildService();

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-open-1',
        folio: 'SIM-2026-0100',
        departmentId: 'dept-sim',
        currentStatus: 'EN_PROCESO' as ReportStatusEnum,
      });

      await expect(
        service.toggleResolvedReportVisibility(
          'rep-open-1',
          { isHidden: true },
          adminUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('impide a un supervisor ocultar reportes de otra dependencia', async () => {
      const { service, reportsRepo } = buildService();

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-obp-1',
        folio: 'OBP-2026-0050',
        departmentId: 'dept-obp',
        currentStatus: 'RESUELTO' as ReportStatusEnum,
      });

      await expect(
        service.toggleResolvedReportVisibility(
          'rep-obp-1',
          { isHidden: true },
          supervisorSimas,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('excluye reportes ocultos por defecto en listReports salvo includeHidden para admin/supervisor', async () => {
      const { service, dataSource } = buildService();

      dataSource.query.mockResolvedValue([]);

      await service.listReports({});
      const defaultSql = dataSource.query.mock.calls[0][0] as string;
      expect(defaultSql).toContain('ir.is_hidden = FALSE');

      await service.listReports({ includeHidden: true }, creatorUser);
      const citizenAttemptSql = dataSource.query.mock.calls[1][0] as string;
      expect(citizenAttemptSql).toContain('ir.is_hidden = FALSE');

      await service.listReports({ includeHidden: true }, supervisorSimas);
      const supervisorSql = dataSource.query.mock.calls[2][0] as string;
      expect(supervisorSql).not.toContain('ir.is_hidden = FALSE');
    });
  });
});
