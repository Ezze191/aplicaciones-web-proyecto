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
  HttpException,
  NotFoundException,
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

  describe('Cobertura extendida de ReportsService (duplicados, filtros, despacho, rechazo y estatus)', () => {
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
      email: 'admin@simas.com.mx',
      role: 'ROLE_SUPERVISOR',
      roleLabel: 'Supervisor',
      departmentId: 'dept-sim',
      departmentCode: 'SIM',
    };

    const sampleRow = (overrides?: Record<string, unknown>) => ({
      id: 'rep-1',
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
      upvotes_count: 2,
      master_report_id: null,
      is_hidden: false,
      hidden_at: null,
      created_at: new Date(),
      resolved_at: null,
      lat: 25.5428,
      lng: -103.4068,
      distance_meters: 18.4,
      assigned_crew_id: null,
      assigned_crew_name: null,
      work_order_id: null,
      work_order_folio: null,
      work_order_status: null,
      work_order_notes: null,
      before_image_url: '/uploads/antes.webp',
      after_image_url: null,
      ...overrides,
    });

    it('checkDuplicates ordena duplicados exactos primero y calcula flags de voto', async () => {
      const { service, dataSource } = buildService();

      dataSource.query
        .mockResolvedValueOnce([
          {
            report_id: 'r-near',
            folio: 'SIM-2026-0010',
            citizen_id: neighborUser.id,
            current_status: 'REGISTRADO',
            risk_level: 'MEDIO',
            upvotes_count: 1,
            address_reference: 'Av. Morelos',
            description: 'Otra descripción',
            category_name: 'Fuga',
            department_name: 'SIMAS',
            department_code: 'SIM',
            before_image_url: null,
            distance_meters: 10.2,
          },
          {
            report_id: 'r-exact',
            folio: 'SIM-2026-0011',
            citizen_id: creatorUser.id,
            current_status: 'ASIGNADO',
            risk_level: 'ALTO',
            upvotes_count: 3,
            address_reference: 'Av. Juárez',
            description: 'Fuga de agua potable',
            category_name: 'Fuga',
            department_name: 'SIMAS',
            department_code: 'SIM',
            before_image_url: '/uploads/f.webp',
            distance_meters: 25.7,
          },
        ])
        .mockResolvedValueOnce([]);

      const res = await service.checkDuplicates(
        {
          lat: 25.5428,
          lng: -103.4068,
          categoryId: 'cat-1',
          description: 'Fuga de agua potable',
          riskLevel: 'ALTO',
        },
        creatorUser,
      );

      expect(res.hasDuplicates).toBe(true);
      expect(res.hasExactDuplicate).toBe(true);
      expect(res.matches[0].reportId).toBe('r-exact');
      expect(res.matches[0].isOwnReport).toBe(true);
      expect(res.matches[0].hasUserUpvoted).toBe(true);
    });

    it('createReport valida jurisdicción, límite antispam, categoría inexistente y duplicado exacto', async () => {
      const { service, dataSource, categoriesRepo } = buildService();

      await expect(
        service.createReport(
          {
            categoryId: 'cat-1',
            lat: 19.4326,
            lng: -99.1332,
            addressReference: 'CDMX',
            description: 'Fuera de zona',
            imageUrl: '/uploads/x.webp',
          },
          creatorUser,
        ),
      ).rejects.toThrow(BadRequestException);

      dataSource.query.mockResolvedValueOnce([{ count: '5' }]);
      await expect(
        service.createReport(
          {
            categoryId: 'cat-1',
            lat: 25.5428,
            lng: -103.4068,
            addressReference: 'Torreón',
            description: 'Spam',
            imageUrl: '/uploads/x.webp',
          },
          creatorUser,
        ),
      ).rejects.toThrow(HttpException);

      dataSource.query.mockResolvedValueOnce([{ count: '0' }]);
      categoriesRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.createReport(
          {
            categoryId: 'cat-missing',
            lat: 25.5428,
            lng: -103.4068,
            addressReference: 'Torreón',
            description: 'Cat missing',
            imageUrl: '/uploads/x.webp',
          },
          creatorUser,
        ),
      ).rejects.toThrow(NotFoundException);

      dataSource.query
        .mockResolvedValueOnce([{ count: '0' }])
        .mockResolvedValueOnce([{ folio: 'SIM-2026-0099' }]);
      categoriesRepo.findOne.mockResolvedValueOnce({
        id: 'cat-1',
        priorityWeight: 5,
        department: { id: 'dept-sim', code: 'SIM', defaultSlaHours: 24 },
      });
      await expect(
        service.createReport(
          {
            categoryId: 'cat-1',
            lat: 25.5428,
            lng: -103.4068,
            addressReference: 'Torreón',
            description: 'Fuga idéntica',
            imageUrl: '/uploads/x.webp',
          },
          creatorUser,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('listReports aplica todos los filtros y listMyReports retorna reportes del ciudadano', async () => {
      const { service, dataSource } = buildService();

      dataSource.query
        .mockResolvedValueOnce([sampleRow()])
        .mockResolvedValueOnce([]);

      const filtered = await service.listReports(
        {
          departmentCode: 'sim',
          status: 'REGISTRADO',
          kanbanStatus: 'nuevos',
          riskLevel: 'ALTO',
          minUpvotes: 1,
          colonia: 'Centro',
          search: 'SIM-2026',
          dateFrom: '2026-01-01T00:00:00Z',
          dateTo: '2026-12-31T23:59:59Z',
          lat: 25.5428,
          lng: -103.4068,
          radiusMeters: 500,
          crewId: 'unassigned',
          slaStatus: 'en_riesgo',
        },
        adminUser,
      );

      expect(filtered).toHaveLength(1);
      expect(filtered[0].folio).toBe('SIM-2026-0001');

      dataSource.query
        .mockResolvedValueOnce([sampleRow()])
        .mockResolvedValueOnce([{ report_id: 'rep-1' }]);
      const mine = await service.listMyReports(creatorUser);
      expect(mine).toHaveLength(1);
      expect(mine[0].hasUserUpvoted).toBe(true);
    });

    it('getByFolio valida formato, maneja 404 y retorna detalle completo con historial y evidencias', async () => {
      const { service, dataSource } = buildService();

      await expect(service.getByFolio('INVALIDO')).rejects.toThrow(
        BadRequestException,
      );

      dataSource.query.mockResolvedValueOnce([]);
      await expect(service.getByFolio('SIM-2026-9999')).rejects.toThrow(
        NotFoundException,
      );

      dataSource.query
        .mockResolvedValueOnce([sampleRow()])
        .mockResolvedValueOnce([]);
      // historyRepo & evidencesRepo inside service
      (service as unknown as { historyRepo: { find: jest.Mock } }).historyRepo.find.mockResolvedValueOnce([
        { id: 'h-1', newStatus: 'REGISTRADO' },
      ]);
      (service as unknown as { evidencesRepo: { find: jest.Mock } }).evidencesRepo.find.mockResolvedValueOnce([
        { id: 'ev-1', stage: 'ANTES' },
      ]);

      const detail = await service.getByFolio('sim-2026-0001', creatorUser);
      expect(detail.report.folio).toBe('SIM-2026-0001');
      expect(detail.history).toHaveLength(1);
      expect(detail.evidences).toHaveLength(1);
    });

    it('assignCrew valida permisos/cuadrilla y asigna orden de trabajo con notificaciones', async () => {
      const { service, dataSource, reportsRepo, notificationsService } =
        buildService();
      const crewsRepo = (
        service as unknown as { crewsRepo: { findOne: jest.Mock } }
      ).crewsRepo;

      reportsRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.assignCrew('missing', { crewId: 'c-1' }, supervisorSimas),
      ).rejects.toThrow(NotFoundException);

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-obp',
        departmentId: 'dept-obp',
      });
      await expect(
        service.assignCrew('rep-obp', { crewId: 'c-1' }, supervisorSimas),
      ).rejects.toThrow(ForbiddenException);

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-1',
        departmentId: 'dept-sim',
      });
      crewsRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.assignCrew('rep-1', { crewId: 'c-missing' }, supervisorSimas),
      ).rejects.toThrow(NotFoundException);

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-1',
        departmentId: 'dept-sim',
      });
      crewsRepo.findOne.mockResolvedValueOnce({
        id: 'c-obp',
        isActive: true,
        departmentId: 'dept-obp',
      });
      await expect(
        service.assignCrew('rep-1', { crewId: 'c-obp' }, supervisorSimas),
      ).rejects.toThrow(BadRequestException);

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-1',
        folio: 'SIM-2026-0001',
        citizenId: creatorUser.id,
        departmentId: 'dept-sim',
        currentStatus: 'REGISTRADO',
        addressReference: 'Av. Juárez #100',
        createdAt: new Date(),
        department: { id: 'dept-sim', code: 'SIM', name: 'SIMAS', defaultSlaHours: 24 },
        citizen: { email: creatorUser.email, firstName: 'César', lastName: 'Autor' },
      });
      crewsRepo.findOne.mockResolvedValueOnce({
        id: 'crew-1',
        name: 'Cuadrilla 04',
        isActive: true,
        departmentId: 'dept-sim',
        leaderUserId: 'leader-1',
      });
      dataSource.query
        .mockResolvedValueOnce([{ max_seq: '4' }])
        .mockResolvedValueOnce([
          sampleRow({
            current_status: 'ASIGNADO',
            assigned_crew_id: 'crew-1',
            assigned_crew_name: 'Cuadrilla 04',
          }),
        ]);
      const mockManager = { query: jest.fn().mockResolvedValue([]) };
      dataSource.transaction.mockImplementation(
        (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
      );

      const assigned = await service.assignCrew(
        'rep-1',
        { crewId: 'crew-1', notes: 'Atender hoy' },
        supervisorSimas,
      );

      expect(assigned.currentStatus).toBe('ASIGNADO');
      expect(notificationsService.sendEventEmail).toHaveBeenCalledWith(
        'REPORT_ASSIGNED',
        expect.objectContaining({ folio: 'SIM-2026-0001' }),
      );
    });

    it('rejectReport y updateStatus validan reglas de transición y permisos', async () => {
      const { service, dataSource, reportsRepo, notificationsService } =
        buildService();

      reportsRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.rejectReport('missing', { reason: 'No procede' }, supervisorSimas),
      ).rejects.toThrow(NotFoundException);

      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-1',
        folio: 'SIM-2026-0001',
        citizenId: creatorUser.id,
        departmentId: 'dept-sim',
        currentStatus: 'REGISTRADO',
        citizen: { email: creatorUser.email, firstName: 'César', lastName: 'Autor' },
      });
      const mockManager = { query: jest.fn().mockResolvedValue([]) };
      dataSource.transaction.mockImplementation(
        (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
      );
      dataSource.query.mockResolvedValueOnce([
        sampleRow({ current_status: 'RECHAZADO' }),
      ]);

      const rejected = await service.rejectReport(
        'rep-1',
        { reason: 'Fuera de competencia municipal' },
        supervisorSimas,
      );
      expect(rejected.currentStatus).toBe('RECHAZADO');
      expect(notificationsService.sendEventEmail).toHaveBeenCalledWith(
        'REPORT_REJECTED',
        expect.objectContaining({ folio: 'SIM-2026-0001' }),
      );

      // updateStatus bloquea transiciones exclusivas de cuadrilla
      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-1',
        departmentId: 'dept-sim',
        currentStatus: 'ASIGNADO',
      });
      await expect(
        service.updateStatus('rep-1', { status: 'EN_PROCESO' }, supervisorSimas),
      ).rejects.toThrow(ForbiddenException);

      // updateStatus permite mover REGISTRADO -> VALIDADO
      reportsRepo.findOne.mockResolvedValueOnce({
        id: 'rep-1',
        folio: 'SIM-2026-0001',
        citizenId: creatorUser.id,
        departmentId: 'dept-sim',
        currentStatus: 'REGISTRADO',
      });
      dataSource.query.mockResolvedValueOnce([
        sampleRow({ current_status: 'VALIDADO' }),
      ]);
      const validated = await service.updateStatus(
        'rep-1',
        { status: 'VALIDADO', notes: 'Verificado en gabinete' },
        supervisorSimas,
      );
      expect(validated.currentStatus).toBe('VALIDADO');
    });
  });
});
