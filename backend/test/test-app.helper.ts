jest.mock('fs/promises', () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
  writeFile: jest.fn().mockResolvedValue(undefined),
  rename: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@nestjs/typeorm', () => {
  const { Inject } = require('@nestjs/common');
  const getRepositoryToken = (entity: { name?: string }) =>
    `${entity?.name ?? String(entity)}Repository`;
  return {
    InjectRepository: (entity: { name?: string }) =>
      Inject(getRepositoryToken(entity)),
    getRepositoryToken,
  };
});

jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {
    get(key: string, defaultValue?: string) {
      return defaultValue;
    }
  },
}));

jest.mock('resend', () => ({
  Resend: class Resend {},
}));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AnalyticsController } from '../src/analytics/analytics.controller';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { UserRole } from '../src/auth/constants/roles.constants';
import { RoleEntity } from '../src/auth/entities/role.entity';
import { UserEntity } from '../src/auth/entities/user.entity';
import { CatalogsController } from '../src/catalogs/catalogs.controller';
import { CatalogsService } from '../src/catalogs/catalogs.service';
import { DepartmentEntity } from '../src/catalogs/entities/department.entity';
import { ReportCategoryEntity } from '../src/catalogs/entities/report-category.entity';
import { haversineDistanceMeters } from '../src/common/utils/geo.util';
import { CrewsController } from '../src/crews/crews.controller';
import { CrewsService } from '../src/crews/crews.service';
import { FieldCrewEntity } from '../src/crews/entities/field-crew.entity';
import { NotificationEntity } from '../src/notifications/entities/notification.entity';
import { NotificationsController } from '../src/notifications/notifications.controller';
import { NotificationsService } from '../src/notifications/notifications.service';
import { ResendService } from '../src/notifications/resend.service';
import { CitizenUpvoteEntity } from '../src/reports/entities/citizen-upvote.entity';
import {
  IncidentReportEntity,
  ReportStatusEnum,
  RiskLevel,
} from '../src/reports/entities/incident-report.entity';
import { PhotographicEvidenceEntity } from '../src/reports/entities/photographic-evidence.entity';
import { ReportStatusHistoryEntity } from '../src/reports/entities/report-status-history.entity';
import { ReportsController } from '../src/reports/reports.controller';
import { ReportsService } from '../src/reports/reports.service';
import { StorageController } from '../src/storage/storage.controller';
import { StorageService } from '../src/storage/storage.service';
import { WorkOrderEntity } from '../src/work-orders/entities/work-order.entity';
import { WorkOrdersController } from '../src/work-orders/work-orders.controller';
import { WorkOrdersService } from '../src/work-orders/work-orders.service';

export interface InMemoryReportRecord {
  id: string;
  folio: string;
  citizenId: string | null;
  departmentId: string;
  categoryId: string;
  riskLevel: RiskLevel;
  currentStatus: ReportStatusEnum;
  lat: number;
  lng: number;
  addressReference: string;
  description: string;
  upvotesCount: number;
  masterReportId: string | null;
  isHidden: boolean;
  hiddenAt: Date | null;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface InMemoryWorkOrderRecord {
  id: string;
  orderFolio: string;
  reportId: string;
  crewId: string;
  assignedAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  durationSeconds: number | null;
  slaDeadline: Date;
  status: string;
  fieldNotes: string | null;
}

export async function createE2ETestContext() {
  const roles: RoleEntity[] = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      name: UserRole.ADMIN,
      description: 'Administrador General',
      permissions: ['*'],
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      name: UserRole.SUPERVISOR,
      description: 'Supervisor de Dependencia',
      permissions: ['reports:read', 'reports:assign', 'kanban:write'],
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      name: UserRole.CREW,
      description: 'Operador de Cuadrilla',
      permissions: ['work_orders:read', 'work_orders:resolve'],
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      name: UserRole.CITIZEN,
      description: 'Ciudadano',
      permissions: ['reports:create', 'reports:read', 'reports:upvote'],
    },
  ];

  const departments: DepartmentEntity[] = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      code: 'SIM',
      name: 'SIMAS Torreón',
      iconName: 'Droplets',
      colorHex: '#0284C7',
      defaultSlaHours: 24,
      categories: [],
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      code: 'OLA',
      name: 'La OLA',
      iconName: 'Trash2',
      colorHex: '#16A34A',
      defaultSlaHours: 48,
      categories: [],
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      code: 'OBP',
      name: 'Obras Públicas',
      iconName: 'Construction',
      colorHex: '#D97706',
      defaultSlaHours: 72,
      categories: [],
    },
  ];

  const categories: ReportCategoryEntity[] = [
    {
      id: '30000000-0000-4000-8000-000000000001',
      departmentId: departments[0].id,
      department: departments[0],
      name: 'Fuga de Agua Potable',
      description: 'Derrame visible en red potable',
      priorityWeight: 4,
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      departmentId: departments[1].id,
      department: departments[1],
      name: 'Acumulación de Basura / Tiradero Clandestino',
      description: 'Desechos en vía pública',
      priorityWeight: 2,
    },
  ];

  const defaultPasswordHash = await bcrypt.hash('Torreon2026!', 4);
  const simasAdminHash = await bcrypt.hash('SimasAdmin2026!', 4);
  const simasOperHash = await bcrypt.hash('SimasOper2026!', 4);

  const users: UserEntity[] = [
    {
      id: '40000000-0000-4000-8000-000000000001',
      email: 'admin@torreon.gob.mx',
      passwordHash: defaultPasswordHash,
      firstName: 'Admin',
      lastName: 'General',
      phone: '8710000001',
      roleId: roles[0].id,
      role: roles[0],
      departmentId: null,
      department: null,
      isActive: true,
      activeSessionId: null,
      resetToken: null,
      resetTokenExpiresAt: null,
      createdAt: new Date(),
    },
    {
      id: '40000000-0000-4000-8000-000000000002',
      email: 'admin@simas.com.mx',
      passwordHash: simasAdminHash,
      firstName: 'Supervisor',
      lastName: 'SIMAS',
      phone: '8710000002',
      roleId: roles[1].id,
      role: roles[1],
      departmentId: departments[0].id,
      department: departments[0],
      isActive: true,
      activeSessionId: null,
      resetToken: null,
      resetTokenExpiresAt: null,
      createdAt: new Date(),
    },
    {
      id: '40000000-0000-4000-8000-000000000003',
      email: 'operador@flotilla.simas.com.mx',
      passwordHash: simasOperHash,
      firstName: 'Roberto',
      lastName: 'Operador',
      phone: '8710000003',
      roleId: roles[2].id,
      role: roles[2],
      departmentId: departments[0].id,
      department: departments[0],
      isActive: true,
      activeSessionId: null,
      resetToken: null,
      resetTokenExpiresAt: null,
      createdAt: new Date(),
    },
    {
      id: '40000000-0000-4000-8000-000000000004',
      email: 'ciudadano@correo.com',
      passwordHash: defaultPasswordHash,
      firstName: 'Juan',
      lastName: 'Ciudadano',
      phone: '8710000004',
      roleId: roles[3].id,
      role: roles[3],
      departmentId: null,
      department: null,
      isActive: true,
      activeSessionId: null,
      resetToken: null,
      resetTokenExpiresAt: null,
      createdAt: new Date(),
    },
    {
      id: '40000000-0000-4000-8000-000000000005',
      email: 'inactivo@correo.com',
      passwordHash: defaultPasswordHash,
      firstName: 'Inactivo',
      lastName: 'Usuario',
      phone: '8710000005',
      roleId: roles[3].id,
      role: roles[3],
      departmentId: null,
      department: null,
      isActive: false,
      activeSessionId: null,
      resetToken: null,
      resetTokenExpiresAt: null,
      createdAt: new Date(),
    },
  ];

  const crews: FieldCrewEntity[] = [
    {
      id: '50000000-0000-4000-8000-000000000001',
      departmentId: departments[0].id,
      department: departments[0],
      name: 'Cuadrilla #1 - SIMAS Centro',
      coveragePolygon: 'POLYGON((-103.5 25.5, -103.3 25.5, -103.3 25.6, -103.5 25.6, -103.5 25.5))',
      isActive: true,
      leaderUserId: users[2].id,
      leaderUser: users[2],
    },
  ];

  const reports: InMemoryReportRecord[] = [];
  const workOrders: InMemoryWorkOrderRecord[] = [];
  const statusHistory: Array<{
    id: string;
    reportId: string;
    previousStatus: string;
    newStatus: string;
    changedByUserId: string;
    notes: string | null;
    createdAt: Date;
  }> = [];
  const upvotes: Array<{
    id: string;
    reportId: string;
    deviceOrUserId: string;
    ipAddress: string;
    createdAt: Date;
  }> = [];
  const evidences: Array<{
    id: string;
    reportId: string;
    stage: string;
    imageUrl: string;
    lat: number;
    lng: number;
    verifiedInSitu: boolean;
    capturedAt: Date;
  }> = [];
  const notifications: Array<{
    id: string;
    userId: string | null;
    departmentId: string | null;
    reportId: string | null;
    title: string;
    message: string;
    type: string;
    isRead: boolean;
    createdAt: Date;
  }> = [];
  const notificationReads: Array<{
    notificationId: string;
    userId: string;
    readAt: Date | null;
    dismissedAt: Date | null;
  }> = [];
  const sentEmails: Array<{ eventType: string; data: Record<string, unknown> }> =
    [];

  const mapEnrichedReport = (r: InMemoryReportRecord) => {
    const dept = departments.find((d) => d.id === r.departmentId)!;
    const cat = categories.find((c) => c.id === r.categoryId)!;
    const wo = [...workOrders]
      .reverse()
      .find((w) => w.reportId === r.id);
    const crew = wo ? crews.find((c) => c.id === wo.crewId) : undefined;
    const before = evidences.find(
      (e) => e.reportId === r.id && e.stage === 'ANTES',
    );
    const after = [...evidences]
      .reverse()
      .find((e) => e.reportId === r.id && e.stage === 'DESPUES');
    return {
      id: r.id,
      folio: r.folio,
      citizen_id: r.citizenId,
      department_id: r.departmentId,
      department_code: dept.code,
      department_name: dept.name,
      department_color: dept.colorHex,
      department_sla_hours: dept.defaultSlaHours,
      category_id: r.categoryId,
      category_name: cat.name,
      category_weight: cat.priorityWeight,
      risk_level: r.riskLevel,
      current_status: r.currentStatus,
      address_reference: r.addressReference,
      description: r.description,
      upvotes_count: r.upvotesCount,
      master_report_id: r.masterReportId,
      is_hidden: r.isHidden,
      hidden_at: r.hiddenAt,
      created_at: r.createdAt,
      resolved_at: r.resolvedAt,
      lat: r.lat,
      lng: r.lng,
      distance_meters: null,
      assigned_crew_id: wo?.crewId ?? null,
      assigned_crew_name: crew?.name ?? null,
      work_order_id: wo?.id ?? null,
      work_order_folio: wo?.orderFolio ?? null,
      work_order_status: wo?.status ?? null,
      work_order_notes: wo?.fieldNotes ?? null,
      before_image_url: before?.imageUrl ?? null,
      after_image_url: after?.imageUrl ?? null,
    };
  };

  const executeQuery = async (sql: string, params: unknown[] = []) => {
    const norm = sql.replace(/\s+/g, ' ').trim();

    // 1. FolioFactory
    if (norm.includes('SELECT folio FROM incident_reports WHERE folio LIKE')) {
      const prefix = String(params[0]).replace('%', '');
      return reports
        .filter((r) => r.folio.startsWith(prefix))
        .map((r) => ({ folio: r.folio }));
    }
    if (norm.includes('SELECT id FROM incident_reports WHERE folio = $1')) {
      return reports
        .filter((r) => r.folio === params[0])
        .map((r) => ({ id: r.id }));
    }
    if (norm === 'SELECT COUNT(*) AS count FROM work_orders') {
      return [{ count: String(workOrders.length) }];
    }

    // 2. Reports rate-limit & duplicates
    if (norm.includes('SELECT COUNT(*) AS count FROM incident_reports WHERE citizen_id = $1')) {
      const count = reports.filter((r) => r.citizenId === params[0]).length;
      return [{ count: String(count) }];
    }
    if (norm.includes('SELECT ir.folio FROM incident_reports ir WHERE ir.category_id = $1')) {
      const [catId, risk, desc, lng, lat] = params;
      return reports
        .filter(
          (r) =>
            r.categoryId === catId &&
            r.riskLevel === risk &&
            r.description.trim().toLowerCase() === String(desc).trim().toLowerCase() &&
            r.currentStatus !== 'RESUELTO' &&
            r.currentStatus !== 'RECHAZADO' &&
            haversineDistanceMeters(Number(lat), Number(lng), r.lat, r.lng) <= 50,
        )
        .map((r) => ({ folio: r.folio }));
    }
    if (norm.includes('AS distance_meters FROM incident_reports ir JOIN report_categories')) {
      const [lng, lat, catId, radius] = params;
      return reports
        .filter(
          (r) =>
            r.categoryId === catId &&
            r.currentStatus !== 'RESUELTO' &&
            r.currentStatus !== 'RECHAZADO' &&
            !r.masterReportId,
        )
        .map((r) => {
          const dist = haversineDistanceMeters(Number(lat), Number(lng), r.lat, r.lng);
          const dept = departments.find((d) => d.id === r.departmentId)!;
          const cat = categories.find((c) => c.id === r.categoryId)!;
          const before = evidences.find(
            (e) => e.reportId === r.id && e.stage === 'ANTES',
          );
          return {
            report_id: r.id,
            folio: r.folio,
            citizen_id: r.citizenId,
            current_status: r.currentStatus,
            risk_level: r.riskLevel,
            upvotes_count: r.upvotesCount,
            address_reference: r.addressReference,
            description: r.description,
            category_name: cat.name,
            department_name: dept.name,
            department_code: dept.code,
            before_image_url: before?.imageUrl ?? null,
            distance_meters: dist,
          };
        })
        .filter((r) => r.distance_meters <= Number(radius));
    }

    // 3. Upvote lookups
    if (norm.includes('SELECT report_id FROM citizen_upvotes WHERE device_or_user_id = $1')) {
      return upvotes
        .filter((u) => u.deviceOrUserId === params[0])
        .map((u) => ({ report_id: u.reportId }));
    }

    // 4. Insert / Update incident_reports, evidences, history, upvotes, work_orders
    if (norm.startsWith('INSERT INTO incident_reports')) {
      const id = randomUUID();
      reports.push({
        id,
        folio: String(params[0]),
        citizenId: (params[1] as string | null) ?? null,
        departmentId: String(params[2]),
        categoryId: String(params[3]),
        riskLevel: params[4] as RiskLevel,
        currentStatus: 'REGISTRADO',
        lng: Number(params[5]),
        lat: Number(params[6]),
        addressReference: String(params[7]),
        description: String(params[8]),
        upvotesCount: 1,
        masterReportId: (params[9] as string | null) ?? null,
        isHidden: false,
        hiddenAt: null,
        createdAt: new Date(),
        resolvedAt: null,
      });
      return [{ id }];
    }
    if (norm.startsWith('INSERT INTO photographic_evidences')) {
      const stage = norm.includes("'DESPUES'") ? 'DESPUES' : 'ANTES';
      evidences.push({
        id: randomUUID(),
        reportId: String(params[0]),
        stage,
        imageUrl: String(params[1]),
        lng: Number(params[2]),
        lat: Number(params[3]),
        verifiedInSitu: stage === 'DESPUES',
        capturedAt: new Date(),
      });
      return [];
    }
    if (norm.startsWith('INSERT INTO report_status_history')) {
      const hasStaticNewStatus = norm.match(/'(REGISTRADO|ASIGNADO|EN_PROCESO|RESUELTO|RECHAZADO)'/g);
      if (norm.includes("VALUES ($1, 'REGISTRADO', 'REGISTRADO'")) {
        statusHistory.push({
          id: randomUUID(),
          reportId: String(params[0]),
          previousStatus: 'REGISTRADO',
          newStatus: 'REGISTRADO',
          changedByUserId: String(params[1]),
          notes: 'Reporte recibido y geo-validado en plataforma.',
          createdAt: new Date(),
        });
      } else if (hasStaticNewStatus && norm.includes("VALUES ($1, $2, '")) {
        statusHistory.push({
          id: randomUUID(),
          reportId: String(params[0]),
          previousStatus: String(params[1]),
          newStatus: hasStaticNewStatus[0].replace(/'/g, ''),
          changedByUserId: String(params[2]),
          notes: String(params[3] ?? ''),
          createdAt: new Date(),
        });
      } else {
        statusHistory.push({
          id: randomUUID(),
          reportId: String(params[0]),
          previousStatus: String(params[1]),
          newStatus: String(params[2]),
          changedByUserId: String(params[3]),
          notes: String(params[4] ?? ''),
          createdAt: new Date(),
        });
      }
      return [];
    }
    if (norm.startsWith('INSERT INTO citizen_upvotes')) {
      const [reportId, voterKey, ip] = params;
      if (!upvotes.some((u) => u.reportId === reportId && u.deviceOrUserId === voterKey)) {
        upvotes.push({
          id: randomUUID(),
          reportId: String(reportId),
          deviceOrUserId: String(voterKey),
          ipAddress: String(ip),
          createdAt: new Date(),
        });
      }
      return [];
    }
    if (norm.includes('UPDATE incident_reports SET upvotes_count = 1 WHERE id = $1')) {
      const rep = reports.find((r) => r.id === params[0]);
      if (rep) rep.upvotesCount = 1;
      return [];
    }
    if (norm.startsWith('INSERT INTO work_orders')) {
      workOrders.push({
        id: randomUUID(),
        orderFolio: String(params[0]),
        reportId: String(params[1]),
        crewId: String(params[2]),
        assignedAt: new Date(),
        startedAt: null,
        completedAt: null,
        durationSeconds: null,
        slaDeadline: params[3] as Date,
        status: 'ASIGNADA',
        fieldNotes: (params[4] as string | null) ?? null,
      });
      return [];
    }
    if (norm.startsWith('UPDATE incident_reports SET current_status =')) {
      const statusMatch = norm.match(/current_status = '([A-Z_]+)'/);
      const newStatus = statusMatch ? (statusMatch[1] as ReportStatusEnum) : (params[0] as ReportStatusEnum);
      const idParam = statusMatch ? params[0] : params[1];
      const rep = reports.find((r) => r.id === idParam);
      if (rep) {
        rep.currentStatus = newStatus;
        if (newStatus === 'RESUELTO') rep.resolvedAt = new Date();
      }
      return [];
    }
    if (norm.startsWith('UPDATE incident_reports SET is_hidden = $1')) {
      const rep = reports.find((r) => r.id === params[1]);
      if (rep) {
        rep.isHidden = Boolean(params[0]);
        rep.hiddenAt = rep.isHidden ? new Date() : null;
      }
      return [];
    }
    if (norm.startsWith('UPDATE work_orders SET status = \'EN_SITIO\'')) {
      const wo = workOrders.find((w) => w.id === params[0]);
      if (wo) {
        wo.status = 'EN_SITIO';
        wo.startedAt = wo.startedAt ?? new Date();
      }
      return [];
    }
    if (norm.startsWith('UPDATE work_orders SET status = \'FINALIZADA\'')) {
      const wo = workOrders.find((w) => w.id === params[1]);
      if (wo) {
        wo.status = 'FINALIZADA';
        wo.completedAt = new Date();
        wo.durationSeconds = 42;
        wo.fieldNotes = String(params[0] ?? '');
      }
      return [];
    }

    // 5. Enriched report views (getReportViewById, listReports, listMyReports)
    if (norm.includes('FROM incident_reports ir JOIN departments d ON d.id = ir.department_id') && norm.includes('WHERE ir.id = $1')) {
      const rep = reports.find((r) => r.id === params[0]);
      return rep ? [mapEnrichedReport(rep)] : [];
    }
    if (norm.includes('FROM incident_reports ir JOIN departments d ON d.id = ir.department_id') && norm.includes('LEFT JOIN LATERAL')) {
      let filtered = [...reports].filter((r) => !r.masterReportId);
      if (norm.includes('ir.is_hidden = FALSE')) {
        filtered = filtered.filter((r) => !r.isHidden);
      }
      if (norm.includes('ir.citizen_id = $1')) {
        filtered = filtered.filter((r) => r.citizenId === params[0]);
      }
      return filtered.map(mapEnrichedReport);
    }

    // 6. WorkOrdersService queries
    if (norm.includes('FROM work_orders wo JOIN field_crews fc')) {
      const crewId = params[0];
      return workOrders
        .filter((w) => w.crewId === crewId)
        .map((w) => {
          const r = reports.find((rep) => rep.id === w.reportId)!;
          const dept = departments.find((d) => d.id === r.departmentId)!;
          const cat = categories.find((c) => c.id === r.categoryId)!;
          const crew = crews.find((c) => c.id === w.crewId)!;
          return {
            work_order_id: w.id,
            order_folio: w.orderFolio,
            work_order_status: w.status,
            assigned_at: w.assignedAt,
            started_at: w.startedAt,
            completed_at: w.completedAt,
            duration_seconds: w.durationSeconds,
            sla_deadline: w.slaDeadline,
            field_notes: w.fieldNotes,
            crew_id: crew.id,
            crew_name: crew.name,
            report_id: r.id,
            folio: r.folio,
            department_id: dept.id,
            department_code: dept.code,
            department_name: dept.name,
            department_color: dept.colorHex,
            department_sla_hours: dept.defaultSlaHours,
            category_name: cat.name,
            category_weight: cat.priorityWeight,
            risk_level: r.riskLevel,
            report_status: r.currentStatus,
            address_reference: r.addressReference,
            description: r.description,
            upvotes_count: r.upvotesCount,
            created_at: r.createdAt,
            resolved_at: r.resolvedAt,
            lat: r.lat,
            lng: r.lng,
            before_image_url: null,
            after_image_url: null,
          };
        });
    }
    if (norm.includes('SELECT ST_Distance( location_geom::geography')) {
      const [lng, lat, reportId] = params;
      const rep = reports.find((r) => r.id === reportId);
      const dist = rep
        ? haversineDistanceMeters(Number(lat), Number(lng), rep.lat, rep.lng)
        : 0;
      return [{ distance_meters: dist }];
    }

    // 7. NotificationsService queries
    if (norm.includes('SELECT u.email, u.first_name, u.last_name, u.is_active, r.name AS role_name')) {
      const u = users.find((usr) => usr.id === params[0]);
      if (!u) return [];
      return [
        {
          email: u.email,
          first_name: u.firstName,
          last_name: u.lastName,
          is_active: u.isActive,
          role_name: u.role?.name ?? '',
        },
      ];
    }
    if (norm.includes('SELECT u.is_active, r.name AS role_name FROM users u')) {
      const u = users.find(
        (usr) => usr.email.toLowerCase() === String(params[0]).toLowerCase(),
      );
      if (!u) return [];
      return [{ is_active: u.isActive, role_name: u.role?.name ?? '' }];
    }
    if (norm.includes('FROM notifications n LEFT JOIN notification_reads nr')) {
      const userId = String(params[0]);
      const deptId = params[1] ? String(params[1]) : null;
      return notifications
        .filter((n) => {
          const dismissed = notificationReads.some(
            (nr) =>
              nr.notificationId === n.id &&
              nr.userId === userId &&
              nr.dismissedAt !== null,
          );
          if (dismissed) return false;
          if (norm.includes('n.department_id IS NOT NULL')) {
            return n.userId === userId || n.departmentId !== null;
          }
          if (deptId) {
            return n.userId === userId || n.departmentId === deptId;
          }
          return n.userId === userId;
        })
        .map((n) => ({
          id: n.id,
          user_id: n.userId,
          department_id: n.departmentId,
          report_id: n.reportId,
          title: n.title,
          message: n.message,
          type: n.type,
          is_read: notificationReads.some(
            (nr) =>
              nr.notificationId === n.id &&
              nr.userId === userId &&
              nr.readAt !== null,
          ),
          created_at: n.createdAt,
        }));
    }
    if (norm.startsWith('INSERT INTO notification_reads')) {
      const userId = String(params[0]);
      for (const n of notifications) {
        if (!notificationReads.some((nr) => nr.notificationId === n.id && nr.userId === userId)) {
          notificationReads.push({
            notificationId: n.id,
            userId,
            readAt: new Date(),
            dismissedAt: norm.includes('dismissed_at') ? new Date() : null,
          });
        }
      }
      return [];
    }

    // 8. AnalyticsService queries
    if (norm.includes('COUNT(*) AS total_reports')) {
      const deptId = params[0] ? String(params[0]) : null;
      const scoped = deptId
        ? reports.filter((r) => r.departmentId === deptId)
        : reports;
      return [
        {
          total_reports: String(scoped.length),
          resolved_reports: String(
            scoped.filter((r) => r.currentStatus === 'RESUELTO').length,
          ),
          pending_reports: String(
            scoped.filter(
              (r) =>
                r.currentStatus !== 'RESUELTO' &&
                r.currentStatus !== 'RECHAZADO',
            ).length,
          ),
          rejected_reports: String(
            scoped.filter((r) => r.currentStatus === 'RECHAZADO').length,
          ),
          avg_resolution_hours: '0.5',
          total_upvotes: String(
            scoped.reduce((sum, r) => sum + Math.max(r.upvotesCount - 1, 0), 0),
          ),
          sla_on_time: String(
            scoped.filter((r) => r.currentStatus === 'RESUELTO').length,
          ),
        },
      ];
    }
    if (norm.includes('FROM departments d LEFT JOIN incident_reports ir')) {
      const deptId = params[0] ? String(params[0]) : null;
      const list = deptId
        ? departments.filter((d) => d.id === deptId)
        : departments;
      return list.map((d) => {
        const deptReports = reports.filter((r) => r.departmentId === d.id);
        return {
          id: d.id,
          code: d.code,
          name: d.name,
          color_hex: d.colorHex,
          total: String(deptReports.length),
          resolved: String(
            deptReports.filter((r) => r.currentStatus === 'RESUELTO').length,
          ),
          pending: String(
            deptReports.filter(
              (r) =>
                r.currentStatus !== 'RESUELTO' &&
                r.currentStatus !== 'RECHAZADO',
            ).length,
          ),
        };
      });
    }
    if (norm.includes('SELECT ir.current_status AS status, COUNT(*)')) {
      const deptId = params[0] ? String(params[0]) : null;
      const scoped = deptId
        ? reports.filter((r) => r.departmentId === deptId)
        : reports;
      const counts = new Map<string, number>();
      for (const r of scoped) {
        counts.set(r.currentStatus, (counts.get(r.currentStatus) ?? 0) + 1);
      }
      return Array.from(counts.entries()).map(([status, c]) => ({
        status,
        count: String(c),
      }));
    }
    if (norm.includes('SELECT ir.risk_level, COUNT(*)')) {
      const deptId = params[0] ? String(params[0]) : null;
      const scoped = deptId
        ? reports.filter((r) => r.departmentId === deptId)
        : reports;
      const counts = new Map<string, number>();
      for (const r of scoped) {
        counts.set(r.riskLevel, (counts.get(r.riskLevel) ?? 0) + 1);
      }
      return Array.from(counts.entries()).map(([risk_level, c]) => ({
        risk_level,
        count: String(c),
      }));
    }
    if (norm.includes('AS lat, ST_X(ir.location_geom) AS lng, ir.upvotes_count')) {
      const deptId = params[0] ? String(params[0]) : null;
      const scoped = deptId
        ? reports.filter((r) => r.departmentId === deptId)
        : reports;
      return scoped.map((r) => {
        const d = departments.find((dep) => dep.id === r.departmentId)!;
        return {
          id: r.id,
          folio: r.folio,
          lat: r.lat,
          lng: r.lng,
          upvotes_count: r.upvotesCount,
          risk_level: r.riskLevel,
          current_status: r.currentStatus,
          department_id: d.id,
          department_code: d.code,
          department_name: d.name,
          department_color: d.colorHex,
          address_reference: r.addressReference,
        };
      });
    }
    if (norm.includes('SELECT COUNT(*) AS count FROM field_crews')) {
      const deptId = params[0] ? String(params[0]) : null;
      const count = deptId
        ? crews.filter((c) => c.isActive && c.departmentId === deptId).length
        : crews.filter((c) => c.isActive).length;
      return [{ count: String(count) }];
    }

    // 9. CrewsService listCrews
    if (norm.includes('FROM field_crews fc JOIN departments d')) {
      return crews.map((c) => {
        const d = departments.find((dep) => dep.id === c.departmentId)!;
        const leader = users.find((u) => u.id === c.leaderUserId)!;
        return {
          id: c.id,
          name: c.name,
          is_active: c.isActive,
          department_id: d.id,
          department_code: d.code,
          department_name: d.name,
          leader_user_id: leader.id,
          leader_name: `${leader.firstName} ${leader.lastName}`,
          leader_email: leader.email,
          leader_phone: leader.phone ?? null,
          active_orders_count: String(
            workOrders.filter(
              (w) => w.crewId === c.id && w.status !== 'FINALIZADA',
            ).length,
          ),
          covers_point: false,
          geojson: null,
        };
      });
    }

    return [];
  };

  const dataSourceMock = {
    query: jest.fn(executeQuery),
    transaction: jest.fn(
      async (cb: (manager: { query: typeof executeQuery }) => Promise<unknown>) =>
        cb({ query: executeQuery }),
    ),
  };

  const usersRepo = {
    findOne: jest.fn(async (opts: { where: { id?: string; email?: string } }) => {
      let found: UserEntity | undefined;
      if (opts?.where?.id) {
        found = users.find((u) => u.id === opts.where.id);
      } else if (opts?.where?.email) {
        found = users.find(
          (u) => u.email.toLowerCase() === opts.where.email?.toLowerCase(),
        );
      }
      if (!found) return null;
      return {
        ...found,
        role: found.role ?? roles.find((r) => r.id === found.roleId),
        department:
          found.department ??
          (found.departmentId
            ? departments.find((d) => d.id === found.departmentId) ?? null
            : null),
      };
    }),
    create: jest.fn((data: Partial<UserEntity>) => ({
      id: randomUUID(),
      createdAt: new Date(),
      activeSessionId: null,
      resetToken: null,
      resetTokenExpiresAt: null,
      ...data,
    })),
    save: jest.fn(async (user: UserEntity) => {
      const idx = users.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        users[idx] = user;
      } else {
        users.push(user);
      }
      return user;
    }),
    update: jest.fn(async (where: { id: string }, partial: Partial<UserEntity>) => {
      const user = users.find((u) => u.id === where.id);
      if (user) Object.assign(user, partial);
      return { affected: user ? 1 : 0 };
    }),
  };

  const rolesRepo = {
    findOne: jest.fn(async (opts: { where: { name: string } }) => {
      return roles.find((r) => r.name === opts?.where?.name) ?? null;
    }),
    find: jest.fn(async () => roles),
  };

  const departmentsRepo = {
    find: jest.fn(async () =>
      departments.map((d) => ({
        ...d,
        categories: categories
          .filter((c) => c.departmentId === d.id)
          .map((c) => ({
            id: c.id,
            departmentId: c.departmentId,
            name: c.name,
            description: c.description,
            priorityWeight: c.priorityWeight,
          })),
      })),
    ),
    findOne: jest.fn(
      async (opts: { where: { id?: string; code?: string } }) => {
        if (opts?.where?.id) {
          return departments.find((d) => d.id === opts.where.id) ?? null;
        }
        if (opts?.where?.code) {
          return departments.find((d) => d.code === opts.where.code) ?? null;
        }
        return null;
      },
    ),
  };

  const categoriesRepo = {
    find: jest.fn(async (opts?: { where?: { departmentId?: string } }) => {
      if (opts?.where?.departmentId) {
        return categories.filter(
          (c) => c.departmentId === opts.where!.departmentId,
        );
      }
      return categories;
    }),
    findOne: jest.fn(async (opts: { where: { id: string } }) => {
      return categories.find((c) => c.id === opts?.where?.id) ?? null;
    }),
  };

  const reportsRepo = {
    findOne: jest.fn(
      async (opts: { where: { id?: string; folio?: string } }) => {
        const found = opts?.where?.id
          ? reports.find((r) => r.id === opts.where.id)
          : reports.find(
              (r) => r.folio.toUpperCase() === opts?.where?.folio?.toUpperCase(),
            );
        if (!found) return null;
        return {
          ...found,
          department: departments.find((d) => d.id === found.departmentId),
          category: categories.find((c) => c.id === found.categoryId),
          citizen: found.citizenId
            ? users.find((u) => u.id === found.citizenId)
            : null,
        };
      },
    ),
  };

  const historyRepo = {
    find: jest.fn(async (opts: { where: { reportId: string } }) => {
      return statusHistory
        .filter((h) => h.reportId === opts?.where?.reportId)
        .map((h) => ({
          ...h,
          changedByUser: users.find((u) => u.id === h.changedByUserId),
        }));
    }),
  };

  const upvotesRepo = {
    findOne: jest.fn(
      async (opts: { where: { reportId: string; deviceOrUserId: string } }) => {
        return (
          upvotes.find(
            (u) =>
              u.reportId === opts.where.reportId &&
              u.deviceOrUserId === opts.where.deviceOrUserId,
          ) ?? null
        );
      },
    ),
    create: jest.fn((data: Record<string, unknown>) => ({
      id: randomUUID(),
      createdAt: new Date(),
      ...data,
    })),
    save: jest.fn(async (entity: { reportId: string; deviceOrUserId: string; ipAddress: string; id: string; createdAt: Date }) => {
      upvotes.push(entity);
      const rep = reports.find((r) => r.id === entity.reportId);
      if (rep) rep.upvotesCount += 1;
      return entity;
    }),
  };

  const evidencesRepo = {
    find: jest.fn(async (opts: { where: { reportId: string } }) => {
      return evidences.filter((e) => e.reportId === opts?.where?.reportId);
    }),
  };

  const crewsRepo = {
    findOne: jest.fn(
      async (opts: { where: { id?: string; leaderUserId?: string } }) => {
        if (opts?.where?.id) {
          return crews.find((c) => c.id === opts.where.id) ?? null;
        }
        if (opts?.where?.leaderUserId) {
          return crews.find((c) => c.leaderUserId === opts.where.leaderUserId) ?? null;
        }
        return null;
      },
    ),
  };

  const workOrdersRepo = {
    findOne: jest.fn(async (opts: { where: { id: string } }) => {
      const wo = workOrders.find((w) => w.id === opts?.where?.id);
      if (!wo) return null;
      const rep = reports.find((r) => r.id === wo.reportId);
      return {
        ...wo,
        crew: crews.find((c) => c.id === wo.crewId),
        report: rep
          ? {
              ...rep,
              department: departments.find((d) => d.id === rep.departmentId),
              citizen: rep.citizenId
                ? users.find((u) => u.id === rep.citizenId)
                : null,
            }
          : null,
      };
    }),
  };

  const notificationsRepo = {
    create: jest.fn((dto: Record<string, unknown>) => ({
      id: randomUUID(),
      isRead: false,
      createdAt: new Date(),
      ...dto,
    })),
    save: jest.fn(async (entity: {
      id: string;
      userId?: string | null;
      departmentId?: string | null;
      reportId?: string | null;
      title: string;
      message: string;
      type?: string;
      isRead: boolean;
      createdAt: Date;
    }) => {
      const item = {
        id: entity.id,
        userId: entity.userId ?? null,
        departmentId: entity.departmentId ?? null,
        reportId: entity.reportId ?? null,
        title: entity.title,
        message: entity.message,
        type: entity.type ?? 'INFO',
        isRead: false,
        createdAt: entity.createdAt,
      };
      notifications.push(item);
      return item;
    }),
  };

  const moduleRef = await Test.createTestingModule({
    imports: [
      JwtModule.register({
        secret: 'siu-e2e-test-secret',
        signOptions: { expiresIn: '30m' },
      }),
    ],
    controllers: [
      AuthController,
      CatalogsController,
      ReportsController,
      WorkOrdersController,
      CrewsController,
      AnalyticsController,
      NotificationsController,
      StorageController,
    ],
    providers: [
      AuthService,
      CatalogsService,
      ReportsService,
      WorkOrdersService,
      CrewsService,
      AnalyticsService,
      NotificationsService,
      ResendService,
      StorageService,
      {
        provide: ConfigService,
        useValue: {
          get: (key: string, fallback?: string) => {
            if (key === 'JWT_SECRET') return 'siu-e2e-test-secret';
            if (key === 'JWT_EXPIRES_IN') return '30m';
            if (key === 'FIELD_VERIFICATION_RADIUS_METERS') return '50';
            if (key === 'STRICT_FIELD_GPS_CHECK') return 'true';
            return fallback;
          },
        },
      },
      { provide: DataSource, useValue: dataSourceMock },
      { provide: getRepositoryToken(UserEntity), useValue: usersRepo },
      { provide: getRepositoryToken(RoleEntity), useValue: rolesRepo },
      { provide: getRepositoryToken(DepartmentEntity), useValue: departmentsRepo },
      { provide: getRepositoryToken(ReportCategoryEntity), useValue: categoriesRepo },
      { provide: getRepositoryToken(IncidentReportEntity), useValue: reportsRepo },
      { provide: getRepositoryToken(ReportStatusHistoryEntity), useValue: historyRepo },
      { provide: getRepositoryToken(CitizenUpvoteEntity), useValue: upvotesRepo },
      { provide: getRepositoryToken(PhotographicEvidenceEntity), useValue: evidencesRepo },
      { provide: getRepositoryToken(FieldCrewEntity), useValue: crewsRepo },
      { provide: getRepositoryToken(WorkOrderEntity), useValue: workOrdersRepo },
      { provide: getRepositoryToken(NotificationEntity), useValue: notificationsRepo },
    ],
  }).compile();

  const notificationsService = moduleRef.get(NotificationsService);
  const originalSendEventEmail =
    notificationsService.sendEventEmail.bind(notificationsService);
  jest
    .spyOn(notificationsService, 'sendEventEmail')
    .mockImplementation(async (eventType, data) => {
      sentEmails.push({ eventType, data: data as unknown as Record<string, unknown> });
      return originalSendEventEmail(eventType, data);
    });

  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  return {
    app,
    moduleRef,
    state: {
      users,
      departments,
      categories,
      crews,
      reports,
      workOrders,
      sentEmails,
      notifications,
    },
  };
}
