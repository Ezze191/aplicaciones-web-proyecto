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
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { WorkOrdersService } from './work-orders.service';

describe('WorkOrdersService', () => {
  const crewUser: AuthenticatedUser = {
    id: 'crew-leader-1',
    email: 'operador@flotilla.simas.com.mx',
    firstName: 'Roberto',
    lastName: 'Operador',
    role: 'ROLE_CREW',
    departmentId: 'dept-sim-1',
    sessionId: 'sess-1',
  };

  const adminUser: AuthenticatedUser = {
    id: 'admin-1',
    email: 'admin@torreon.gob.mx',
    firstName: 'Admin',
    lastName: 'General',
    role: 'ROLE_ADMIN',
    departmentId: null,
    sessionId: 'sess-admin',
  };

  function buildService(options?: {
    strictGeo?: string;
    maxRadius?: string;
    crew?: unknown;
    workOrder?: unknown;
  }) {
    const dataSource = {
      query: jest.fn(),
      transaction: jest.fn(),
    };
    const configService = {
      get: jest.fn((key: string, fallback?: string) => {
        if (key === 'FIELD_VERIFICATION_RADIUS_METERS') {
          return options?.maxRadius ?? '50';
        }
        if (key === 'STRICT_FIELD_GPS_CHECK') {
          return options?.strictGeo ?? 'true';
        }
        return fallback;
      }),
    };
    const workOrdersRepo = {
      findOne: jest.fn().mockResolvedValue(options?.workOrder ?? null),
    };
    const crewsRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(
          options?.crew !== undefined
            ? options.crew
            : { id: 'crew-1', leaderUserId: crewUser.id, name: 'Cuadrilla Centro' },
        ),
    };
    const reportsRepo = {};
    const notificationsService = {
      createInApp: jest.fn().mockResolvedValue(undefined),
      sendEventEmail: jest.fn().mockResolvedValue(undefined),
    };

    const service = new WorkOrdersService(
      dataSource as never,
      configService as never,
      workOrdersRepo as never,
      crewsRepo as never,
      reportsRepo as never,
      notificationsService as never,
    );

    return {
      service,
      dataSource,
      configService,
      workOrdersRepo,
      crewsRepo,
      notificationsService,
    };
  }

  describe('listMyWorkOrders', () => {
    it('throws NotFoundException when operator has no linked crew', async () => {
      const { service } = buildService({ crew: null });

      await expect(service.listMyWorkOrders(crewUser)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lists orders sorted by distanceKm by default and uses Torreon fallback coordinates', async () => {
      const { service, dataSource } = buildService();
      const now = new Date();
      dataSource.query.mockResolvedValue([
        {
          work_order_id: 'wo-far',
          order_folio: 'OT-SIM-2026-001',
          work_order_status: 'ASIGNADA',
          assigned_at: now,
          started_at: null,
          completed_at: null,
          duration_seconds: null,
          sla_deadline: new Date(now.getTime() + 3600_000),
          field_notes: null,
          crew_id: 'crew-1',
          crew_name: 'Cuadrilla Centro',
          report_id: 'rep-far',
          folio: 'SIM-2026-1001',
          department_id: 'dept-sim-1',
          department_code: 'SIM',
          department_name: 'SIMAS',
          department_color: '#0284C7',
          department_sla_hours: 24,
          category_name: 'Fuga de Agua Potable',
          category_weight: 4,
          risk_level: 'CRITICO',
          report_status: 'ASIGNADO',
          address_reference: 'Lejos',
          description: 'Fuga grande',
          upvotes_count: 10,
          created_at: now,
          resolved_at: null,
          lat: 25.58,
          lng: -103.35,
          before_image_url: '/uploads/antes1.jpg',
          after_image_url: null,
        },
        {
          work_order_id: 'wo-near',
          order_folio: 'OT-SIM-2026-002',
          work_order_status: 'ASIGNADA',
          assigned_at: now,
          started_at: null,
          completed_at: null,
          duration_seconds: 120,
          sla_deadline: new Date(now.getTime() + 3600_000),
          field_notes: 'Notas',
          crew_id: 'crew-1',
          crew_name: 'Cuadrilla Centro',
          report_id: 'rep-near',
          folio: 'SIM-2026-1002',
          department_id: 'dept-sim-1',
          department_code: 'SIM',
          department_name: 'SIMAS',
          department_color: '#0284C7',
          department_sla_hours: 24,
          category_name: 'Baja Presión',
          category_weight: 1,
          risk_level: 'BAJO',
          report_status: 'ASIGNADO',
          address_reference: 'Centro',
          description: 'Baja presion',
          upvotes_count: 1,
          created_at: now,
          resolved_at: null,
          lat: 25.543,
          lng: -103.407,
          before_image_url: null,
          after_image_url: null,
        },
      ]);

      const byDistance = await service.listMyWorkOrders(crewUser);
      expect(byDistance).toHaveLength(2);
      expect(byDistance[0].id).toBe('wo-near');
      expect(byDistance[0].departmentColor).toBe('#0284C7');
      expect(byDistance[0].durationSeconds).toBe(120);
      expect(byDistance[1].distanceKm).toBeGreaterThan(byDistance[0].distanceKm);

      const byUrgency = await service.listMyWorkOrders(crewUser, {
        lat: 25.5428,
        lng: -103.4068,
        sort: 'urgencia',
      });
      expect(byUrgency[0].id).toBe('wo-far');
      expect(byUrgency[0].priorityScore).toBeGreaterThan(
        byUrgency[1].priorityScore,
      );
    });
  });

  describe('startWorkOrder', () => {
    const sampleWorkOrder = {
      id: 'wo-1',
      reportId: 'rep-1',
      crew: { id: 'crew-1', leaderUserId: 'crew-leader-1', name: 'Cuadrilla 1' },
      report: {
        id: 'rep-1',
        folio: 'SIM-2026-1005',
        currentStatus: 'ASIGNADO',
        departmentId: 'dept-sim-1',
        addressReference: 'Av. Juárez #120',
        citizenId: 'citizen-1',
        citizen: {
          email: 'ciudadano@correo.com',
          firstName: 'Ana',
          lastName: 'López',
        },
      },
    };

    it('throws NotFoundException if work order does not exist', async () => {
      const { service } = buildService({ workOrder: null });
      await expect(
        service.startWorkOrder('wo-missing', {}, crewUser),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws ForbiddenException when non-admin user belongs to another crew', async () => {
      const { service } = buildService({
        workOrder: {
          ...sampleWorkOrder,
          crew: { id: 'crew-2', leaderUserId: 'other-leader', name: 'Otra' },
        },
      });

      await expect(
        service.startWorkOrder('wo-1', {}, crewUser),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('starts work order, inserts before evidence, updates DB and notifies citizen & dept', async () => {
      const { service, dataSource, notificationsService } = buildService({
        workOrder: sampleWorkOrder,
      });

      const managerQueries: Array<{ sql: string; params: unknown[] }> = [];
      dataSource.transaction.mockImplementation(
        async (cb: (m: { query: jest.Mock }) => Promise<void>) => {
          const manager = {
            query: jest.fn(async (sql: string, params: unknown[]) => {
              managerQueries.push({ sql, params });
              return [];
            }),
          };
          await cb(manager);
        },
      );

      const res = await service.startWorkOrder(
        'wo-1',
        {
          beforeImageUrl: '/uploads/antes.webp',
          lat: 25.5428,
          lng: -103.4068,
          notes: 'Iniciando excavación',
        },
        crewUser,
      );

      expect(res).toEqual({
        message: 'Atención en campo iniciada.',
        workOrderId: 'wo-1',
        reportStatus: 'EN_PROCESO',
      });
      expect(managerQueries).toHaveLength(4);
      expect(managerQueries[0].sql).toContain('photographic_evidences');
      expect(managerQueries[1].sql).toContain("status = 'EN_SITIO'");
      expect(managerQueries[2].sql).toContain("current_status = 'EN_PROCESO'");
      expect(managerQueries[3].sql).toContain('report_status_history');
      expect(notificationsService.createInApp).toHaveBeenCalledTimes(2);
      expect(notificationsService.sendEventEmail).toHaveBeenCalledWith(
        'REPORT_IN_PROCESS',
        expect.objectContaining({
          recipientEmail: 'ciudadano@correo.com',
          folio: 'SIM-2026-1005',
        }),
      );
    });

    it('allows ROLE_ADMIN to start any crew work order without beforeImageUrl', async () => {
      const { service, dataSource } = buildService({
        workOrder: {
          ...sampleWorkOrder,
          report: { ...sampleWorkOrder.report, citizenId: null, citizen: null },
        },
      });
      const managerQueries: string[] = [];
      dataSource.transaction.mockImplementation(
        async (cb: (m: { query: jest.Mock }) => Promise<void>) => {
          await cb({
            query: jest.fn(async (sql: string) => {
              managerQueries.push(sql);
              return [];
            }),
          });
        },
      );

      const res = await service.startWorkOrder('wo-1', {}, adminUser);
      expect(res.reportStatus).toBe('EN_PROCESO');
      expect(managerQueries).toHaveLength(3);
    });
  });

  describe('resolveWorkOrder', () => {
    const sampleWorkOrder = {
      id: 'wo-1',
      reportId: 'rep-1',
      crew: { id: 'crew-1', leaderUserId: 'crew-leader-1', name: 'Cuadrilla 1' },
      report: {
        id: 'rep-1',
        folio: 'SIM-2026-1005',
        currentStatus: 'EN_PROCESO',
        departmentId: 'dept-sim-1',
        addressReference: 'Blvd. Independencia #400',
        citizenId: 'citizen-1',
        citizen: {
          email: 'ciudadano@correo.com',
          firstName: 'Ana',
          lastName: 'López',
        },
      },
    };

    it('throws NotFoundException and ForbiddenException appropriately', async () => {
      const { service: missingSvc } = buildService({ workOrder: null });
      await expect(
        missingSvc.resolveWorkOrder(
          'wo-missing',
          {
            imageUrl: '/uploads/despues.webp',
            lat: 25.54,
            lng: -103.4,
            captureSource: 'CAMERA',
          },
          crewUser,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      const { service: forbiddenSvc } = buildService({
        workOrder: {
          ...sampleWorkOrder,
          crew: { id: 'crew-2', leaderUserId: 'other-leader', name: 'Otra' },
        },
      });
      await expect(
        forbiddenSvc.resolveWorkOrder(
          'wo-1',
          {
            imageUrl: '/uploads/despues.webp',
            lat: 25.54,
            lng: -103.4,
            captureSource: 'CAMERA',
          },
          crewUser,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects closure when STRICT_FIELD_GPS_CHECK=true and distance > 50m', async () => {
      const { service, dataSource } = buildService({
        workOrder: sampleWorkOrder,
        strictGeo: 'true',
        maxRadius: '50',
      });
      dataSource.query.mockResolvedValue([{ distance_meters: 84.7 }]);

      await expect(
        service.resolveWorkOrder(
          'wo-1',
          {
            imageUrl: '/uploads/despues.webp',
            lat: 25.55,
            lng: -103.41,
            captureSource: 'CAMERA',
          },
          crewUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('resolves work order within 30m with verifiedInSitu=true and sends notifications', async () => {
      const { service, dataSource, notificationsService } = buildService({
        workOrder: sampleWorkOrder,
        strictGeo: 'true',
        maxRadius: '50',
      });
      dataSource.query.mockResolvedValue([{ distance_meters: 14.2 }]);

      const managerQueries: string[] = [];
      dataSource.transaction.mockImplementation(
        async (cb: (m: { query: jest.Mock }) => Promise<void>) => {
          await cb({
            query: jest.fn(async (sql: string) => {
              managerQueries.push(sql);
              return [];
            }),
          });
        },
      );

      const res = await service.resolveWorkOrder(
        'wo-1',
        {
          beforeImageUrl: '/uploads/antes.webp',
          imageUrl: '/uploads/despues.webp',
          lat: 25.5428,
          lng: -103.4068,
          captureSource: 'CAMERA',
          fieldNotes: 'Tubería sellada y pavimento restituido',
        },
        crewUser,
      );

      expect(res).toEqual({
        message: 'Incidencia cerrada correctamente con evidencia auditada.',
        workOrderId: 'wo-1',
        reportStatus: 'RESUELTO',
        verifiedInSitu: true,
        distanceMeters: 14,
      });
      expect(managerQueries).toHaveLength(5);
      expect(notificationsService.createInApp).toHaveBeenCalledTimes(2);
      expect(notificationsService.sendEventEmail).toHaveBeenCalledWith(
        'REPORT_RESOLVED',
        expect.objectContaining({
          folio: 'SIM-2026-1005',
          afterPhotoUrl: '/uploads/despues.webp',
        }),
      );
    });

    it('marks verifiedInSitu=false when distance is 45m (<=50m) or allows closure when STRICT_FIELD_GPS_CHECK=false', async () => {
      const { service, dataSource } = buildService({
        workOrder: sampleWorkOrder,
        strictGeo: 'false',
        maxRadius: '50',
      });
      dataSource.query.mockResolvedValue([{ distance_meters: 45 }]);
      dataSource.transaction.mockImplementation(
        async (cb: (m: { query: jest.Mock }) => Promise<void>) => {
          await cb({ query: jest.fn().mockResolvedValue([]) });
        },
      );

      const res = await service.resolveWorkOrder(
        'wo-1',
        {
          imageUrl: '/uploads/despues.webp',
          lat: 25.543,
          lng: -103.407,
          captureSource: 'CAMERA',
        },
        crewUser,
      );

      expect(res.verifiedInSitu).toBe(false);
      expect(res.distanceMeters).toBe(45);
    });
  });
});
