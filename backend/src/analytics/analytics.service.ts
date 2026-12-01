import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { resolveColoniaForReport } from '../common/utils/geo.util';

interface KpiRow {
  total_reports: string;
  resolved_reports: string;
  pending_reports: string;
  rejected_reports: string;
  avg_resolution_hours: string | null;
  total_upvotes: string;
  sla_on_time: string;
}

interface DepartmentStatRow {
  id: string;
  code: string;
  name: string;
  color_hex: string;
  total: string;
  resolved: string;
  pending: string;
}

interface HeatmapRow {
  id: string;
  folio: string;
  lat: number;
  lng: number;
  upvotes_count: number;
  risk_level: string;
  current_status: string;
  department_id: string;
  department_code: string;
  department_name: string;
  department_color: string;
  address_reference: string;
}

interface DepartmentCatalogRow {
  id: string;
  code: string;
  name: string;
  color_hex: string;
}

export interface ColoniaStatItem {
  colonia: string;
  total: number;
  pending: number;
  resolved: number;
  rejected: number;
  upvotes: number;
  sharePct: number;
}

export interface DepartmentColoniasStats {
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  colorHex: string;
  totalDepartmentReports: number;
  distinctColoniasCount: number;
  topColonia: string | null;
  topColoniaCount: number;
  colonias: ColoniaStatItem[];
}

export interface TopColoniaOverallItem {
  colonia: string;
  total: number;
  pending: number;
  resolved: number;
  upvotes: number;
  byDepartment: Array<{
    departmentCode: string;
    departmentName: string;
    colorHex: string;
    count: number;
  }>;
}

export interface AnalyticsFilters {
  departmentId?: string;
  dateFrom?: string;
  dateTo?: string;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly dataSource: DataSource) {}

  async getDashboard(user: AuthenticatedUser, filters?: AnalyticsFilters) {
    const effectiveDeptId =
      user.role === 'ROLE_SUPERVISOR'
        ? user.departmentId
        : filters?.departmentId;

    const params: unknown[] = [];
    const conditions: string[] = ['ir.master_report_id IS NULL'];

    if (effectiveDeptId) {
      params.push(effectiveDeptId);
      conditions.push(`ir.department_id = $${params.length}`);
    }
    if (filters?.dateFrom) {
      params.push(filters.dateFrom);
      conditions.push(`ir.created_at >= $${params.length}::timestamptz`);
    }
    if (filters?.dateTo) {
      params.push(filters.dateTo);
      conditions.push(`ir.created_at <= $${params.length}::timestamptz`);
    }

    const whereSql = conditions.join(' AND ');

    const [kpiRow] = await this.dataSource.query<KpiRow[]>(
      `
      SELECT
        COUNT(*) AS total_reports,
        COUNT(*) FILTER (WHERE ir.current_status = 'RESUELTO') AS resolved_reports,
        COUNT(*) FILTER (WHERE ir.current_status NOT IN ('RESUELTO', 'RECHAZADO')) AS pending_reports,
        COUNT(*) FILTER (WHERE ir.current_status = 'RECHAZADO') AS rejected_reports,
        ROUND(AVG(EXTRACT(EPOCH FROM (ir.resolved_at - ir.created_at)) / 3600.0) FILTER (WHERE ir.resolved_at IS NOT NULL)::numeric, 1) AS avg_resolution_hours,
        COALESCE(SUM(GREATEST(ir.upvotes_count - 1, 0)), 0) AS total_upvotes,
        COUNT(*) FILTER (
          WHERE ir.current_status = 'RESUELTO'
            AND ir.resolved_at IS NOT NULL
            AND EXTRACT(EPOCH FROM (ir.resolved_at - ir.created_at)) / 3600.0 <= d.default_sla_hours
        ) AS sla_on_time
      FROM incident_reports ir
      JOIN departments d ON d.id = ir.department_id
      WHERE ${whereSql}
      `,
      params,
    );

    const deptJoinConditions: string[] = [
      'ir.department_id = d.id',
      'ir.master_report_id IS NULL',
    ];
    const deptParams: unknown[] = [];

    if (filters?.dateFrom) {
      deptParams.push(filters.dateFrom);
      deptJoinConditions.push(
        `ir.created_at >= $${deptParams.length}::timestamptz`,
      );
    }
    if (filters?.dateTo) {
      deptParams.push(filters.dateTo);
      deptJoinConditions.push(
        `ir.created_at <= $${deptParams.length}::timestamptz`,
      );
    }

    let deptWhereSql = '';
    if (effectiveDeptId) {
      deptParams.push(effectiveDeptId);
      deptWhereSql = `WHERE d.id = $${deptParams.length}`;
    }

    const byDepartment = await this.dataSource.query<DepartmentStatRow[]>(
      `
      SELECT
        d.id,
        d.code,
        d.name,
        d.color_hex,
        COUNT(ir.id) AS total,
        COUNT(ir.id) FILTER (WHERE ir.current_status = 'RESUELTO') AS resolved,
        COUNT(ir.id) FILTER (WHERE ir.current_status NOT IN ('RESUELTO', 'RECHAZADO')) AS pending
      FROM departments d
      LEFT JOIN incident_reports ir ON ${deptJoinConditions.join(' AND ')}
      ${deptWhereSql}
      GROUP BY d.id, d.code, d.name, d.color_hex
      ORDER BY total DESC
      `,
      deptParams,
    );

    const byStatus = await this.dataSource.query<
      { status: string; count: string }[]
    >(
      `
      SELECT ir.current_status AS status, COUNT(*) AS count
      FROM incident_reports ir
      WHERE ${whereSql}
      GROUP BY ir.current_status
      `,
      params,
    );

    const byRiskLevel = await this.dataSource.query<
      { risk_level: string; count: string }[]
    >(
      `
      SELECT ir.risk_level, COUNT(*) AS count
      FROM incident_reports ir
      WHERE ${whereSql}
      GROUP BY ir.risk_level
      `,
      params,
    );

    const reportRows = await this.dataSource.query<HeatmapRow[]>(
      `
      SELECT
        ir.id,
        ir.folio,
        ST_Y(ir.location_geom) AS lat,
        ST_X(ir.location_geom) AS lng,
        ir.upvotes_count,
        ir.risk_level,
        ir.current_status,
        d.id AS department_id,
        d.code AS department_code,
        d.name AS department_name,
        d.color_hex AS department_color,
        ir.address_reference
      FROM incident_reports ir
      JOIN departments d ON d.id = ir.department_id
      WHERE ${whereSql}
      ORDER BY ir.created_at DESC
      `,
      params,
    );

    const [crewCountRow] = effectiveDeptId
      ? await this.dataSource.query<{ count: string }[]>(
          `SELECT COUNT(*) AS count FROM field_crews WHERE is_active = TRUE AND department_id = $1`,
          [effectiveDeptId],
        )
      : await this.dataSource.query<{ count: string }[]>(
          `SELECT COUNT(*) AS count FROM field_crews WHERE is_active = TRUE`,
        );

    const scopedDepartmentStats: DepartmentStatRow[] = effectiveDeptId
      ? byDepartment.filter((d) => d.id === effectiveDeptId)
      : byDepartment;

    const visibleDepartments: DepartmentCatalogRow[] = scopedDepartmentStats;

    const { coloniasByDepartment, topColonias } = this.computeColoniasBreakdown(
      reportRows,
      visibleDepartments,
    );

    const total = Number(kpiRow?.total_reports || 0);
    const resolved = Number(kpiRow?.resolved_reports || 0);
    const slaOnTime = Number(kpiRow?.sla_on_time || 0);

    return {
      kpis: {
        totalReports: total,
        resolvedReports: resolved,
        pendingReports: Number(kpiRow?.pending_reports || 0),
        rejectedReports: Number(kpiRow?.rejected_reports || 0),
        slaCompliancePct:
          resolved > 0 ? Math.round((slaOnTime / resolved) * 1000) / 10 : 100,
        avgResolutionHours: kpiRow?.avg_resolution_hours
          ? Number(kpiRow.avg_resolution_hours)
          : 0,
        groupedConfirmations: Number(kpiRow?.total_upvotes || 0),
        activeCrewsCount: Number(crewCountRow?.count || 0),
      },
      byDepartment: scopedDepartmentStats.map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        colorHex: d.color_hex,
        total: Number(d.total || 0),
        resolved: Number(d.resolved || 0),
        pending: Number(d.pending || 0),
      })),
      byStatus: byStatus.map((s) => ({
        status: s.status,
        count: Number(s.count || 0),
      })),
      byRiskLevel: byRiskLevel.map((r) => ({
        riskLevel: r.risk_level,
        count: Number(r.count || 0),
      })),
      coloniasByDepartment,
      topColonias,
      heatmapPoints: reportRows.slice(0, 500).map((h) => ({
        id: h.id,
        folio: h.folio,
        lat: Number(h.lat),
        lng: Number(h.lng),
        weight:
          (h.risk_level === 'CRITICO' ? 4 : h.risk_level === 'ALTO' ? 3 : 1) +
          Math.min(Number(h.upvotes_count || 0), 20) * 0.25,
        riskLevel: h.risk_level,
        status: h.current_status,
        departmentId: h.department_id,
        departmentCode: h.department_code,
        departmentName: h.department_name,
        departmentColor: h.department_color,
        addressReference: h.address_reference,
      })),
    };
  }

  async getColoniasByDepartment(
    user: AuthenticatedUser,
    filters?: AnalyticsFilters,
  ): Promise<{
    coloniasByDepartment: DepartmentColoniasStats[];
    topColonias: TopColoniaOverallItem[];
  }> {
    const dashboard = await this.getDashboard(user, filters);
    return {
      coloniasByDepartment: dashboard.coloniasByDepartment,
      topColonias: dashboard.topColonias,
    };
  }

  private computeColoniasBreakdown(
    rows: HeatmapRow[],
    departments: DepartmentCatalogRow[],
  ): {
    coloniasByDepartment: DepartmentColoniasStats[];
    topColonias: TopColoniaOverallItem[];
  } {
    type MutableColoniaBucket = {
      colonia: string;
      total: number;
      pending: number;
      resolved: number;
      rejected: number;
      upvotes: number;
    };

    type OverallDeptEntry = {
      departmentCode: string;
      departmentName: string;
      colorHex: string;
      count: number;
    };

    const deptColoniaMap = new Map<string, Map<string, MutableColoniaBucket>>();
    const deptTotals = new Map<string, number>();

    for (const dept of departments) {
      deptColoniaMap.set(dept.id, new Map<string, MutableColoniaBucket>());
      deptTotals.set(dept.id, 0);
    }

    const overallMap = new Map<
      string,
      {
        colonia: string;
        total: number;
        pending: number;
        resolved: number;
        upvotes: number;
        deptCounts: Map<string, OverallDeptEntry>;
      }
    >();

    for (const row of rows) {
      const lat = Number(row.lat);
      const lng = Number(row.lng);
      const colonia = resolveColoniaForReport(row.address_reference, lat, lng);
      const upvotes = Math.max(1, Number(row.upvotes_count || 1));
      const isResolved = row.current_status === 'RESUELTO';
      const isRejected = row.current_status === 'RECHAZADO';
      const isPending = !isResolved && !isRejected;

      if (!deptColoniaMap.has(row.department_id)) {
        deptColoniaMap.set(
          row.department_id,
          new Map<string, MutableColoniaBucket>(),
        );
      }
      const deptBuckets = deptColoniaMap.get(row.department_id)!;
      const existingBucket = deptBuckets.get(colonia) ?? {
        colonia,
        total: 0,
        pending: 0,
        resolved: 0,
        rejected: 0,
        upvotes: 0,
      };
      existingBucket.total += 1;
      if (isPending) existingBucket.pending += 1;
      if (isResolved) existingBucket.resolved += 1;
      if (isRejected) existingBucket.rejected += 1;
      existingBucket.upvotes += upvotes;
      deptBuckets.set(colonia, existingBucket);

      deptTotals.set(
        row.department_id,
        (deptTotals.get(row.department_id) ?? 0) + 1,
      );

      const overallBucket = overallMap.get(colonia) ?? {
        colonia,
        total: 0,
        pending: 0,
        resolved: 0,
        upvotes: 0,
        deptCounts: new Map<string, OverallDeptEntry>(),
      };
      overallBucket.total += 1;
      if (isPending) overallBucket.pending += 1;
      if (isResolved) overallBucket.resolved += 1;
      overallBucket.upvotes += upvotes;

      const deptEntry = overallBucket.deptCounts.get(row.department_id) ?? {
        departmentCode: row.department_code,
        departmentName: row.department_name,
        colorHex: row.department_color,
        count: 0,
      };
      deptEntry.count += 1;
      overallBucket.deptCounts.set(row.department_id, deptEntry);
      overallMap.set(colonia, overallBucket);
    }

    const coloniasByDepartment: DepartmentColoniasStats[] = departments.map(
      (dept) => {
        const deptBuckets =
          deptColoniaMap.get(dept.id) ??
          new Map<string, MutableColoniaBucket>();
        const buckets = Array.from(deptBuckets.values()).sort((a, b) => {
          if (b.total !== a.total) return b.total - a.total;
          if (b.upvotes !== a.upvotes) return b.upvotes - a.upvotes;
          return a.colonia.localeCompare(b.colonia, 'es');
        });

        const totalDeptReports = deptTotals.get(dept.id) ?? 0;
        const colonias: ColoniaStatItem[] = buckets.slice(0, 8).map((b) => ({
          ...b,
          sharePct:
            totalDeptReports > 0
              ? Math.round((b.total / totalDeptReports) * 1000) / 10
              : 0,
        }));

        return {
          departmentId: dept.id,
          departmentCode: dept.code,
          departmentName: dept.name,
          colorHex: dept.color_hex,
          totalDepartmentReports: totalDeptReports,
          distinctColoniasCount: buckets.length,
          topColonia: colonias[0]?.colonia ?? null,
          topColoniaCount: colonias[0]?.total ?? 0,
          colonias,
        };
      },
    );

    const topColonias: TopColoniaOverallItem[] = Array.from(overallMap.values())
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        if (b.upvotes !== a.upvotes) return b.upvotes - a.upvotes;
        return a.colonia.localeCompare(b.colonia, 'es');
      })
      .slice(0, 10)
      .map((item) => ({
        colonia: item.colonia,
        total: item.total,
        pending: item.pending,
        resolved: item.resolved,
        upvotes: item.upvotes,
        byDepartment: Array.from(item.deptCounts.values()).sort(
          (a, b) => b.count - a.count,
        ),
      }));

    return { coloniasByDepartment, topColonias };
  }
}
