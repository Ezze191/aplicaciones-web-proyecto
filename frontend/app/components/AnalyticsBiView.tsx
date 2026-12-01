'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Activity,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import {
  AnalyticsDashboard,
  AuthUser,
  DepartmentColoniasStats,
} from '../lib/api';
import {
  DepartmentLogo,
  inferDepartmentCodeFromEmail,
} from './DepartmentLogo';

const DEPARTMENT_ORIGINAL_COLORS: Record<string, string> = {
  SIM: '#0284C7',
  OLA: '#10B981',
  OBP: '#EA580C',
};

const InteractiveMap = dynamic(
  () => import('./InteractiveMap').then((m) => m.InteractiveMap),
  { ssr: false },
);

interface AnalyticsBiViewProps {
  analytics: AnalyticsDashboard | null;
  loading: boolean;
  currentUser?: AuthUser | null;
}

export const AnalyticsBiView: React.FC<AnalyticsBiViewProps> = ({
  analytics,
  loading,
  currentUser = null,
}) => {
  const [selectedDeptTab, setSelectedDeptTab] = useState<string>('ALL');
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  const isSupervisor = currentUser?.role === 'ROLE_SUPERVISOR';
  const lockedDeptId = isSupervisor ? (currentUser?.departmentId ?? null) : null;
  const lockedDeptCode = isSupervisor
    ? (currentUser?.departmentCode ??
        inferDepartmentCodeFromEmail(currentUser?.email) ??
        null)
    : null;

  const rawByDepartment = analytics?.byDepartment ?? [];
  const byDepartment = React.useMemo(() => {
    if (!isSupervisor) return rawByDepartment;
    return rawByDepartment.filter(
      (d) =>
        (lockedDeptId && d.id === lockedDeptId) ||
        (lockedDeptCode && d.code === lockedDeptCode),
    );
  }, [isSupervisor, rawByDepartment, lockedDeptId, lockedDeptCode]);

  const byStatus = analytics?.byStatus ?? [];
  const byRiskLevel = analytics?.byRiskLevel ?? [];

  const rawHeatmapPoints = analytics?.heatmapPoints ?? [];
  const heatmapPoints = React.useMemo(() => {
    if (!isSupervisor) return rawHeatmapPoints;
    return rawHeatmapPoints.filter(
      (p) =>
        (lockedDeptId && p.departmentId && p.departmentId === lockedDeptId) ||
        (lockedDeptCode && p.departmentCode === lockedDeptCode),
    );
  }, [isSupervisor, rawHeatmapPoints, lockedDeptId, lockedDeptCode]);

  const rawColoniasByDepartment = analytics?.coloniasByDepartment ?? [];
  const coloniasByDepartment = React.useMemo(() => {
    if (!isSupervisor) return rawColoniasByDepartment;
    return rawColoniasByDepartment.filter(
      (d) =>
        (lockedDeptId && d.departmentId === lockedDeptId) ||
        (lockedDeptCode && d.departmentCode === lockedDeptCode),
    );
  }, [isSupervisor, rawColoniasByDepartment, lockedDeptId, lockedDeptCode]);

  const topColonias = analytics?.topColonias ?? [];

  const maxDeptTotal = Math.max(1, ...byDepartment.map((d) => d.total));
  const hasMultipleDepartments =
    !isSupervisor &&
    (byDepartment.length > 1 || coloniasByDepartment.length > 1);

  const effectiveSelectedDeptTab = React.useMemo(() => {
    if (!hasMultipleDepartments) {
      return (
        byDepartment[0]?.id ?? coloniasByDepartment[0]?.departmentId ?? 'ALL'
      );
    }
    if (selectedDeptTab === 'ALL') return 'ALL';
    const exists =
      byDepartment.some((d) => d.id === selectedDeptTab) ||
      coloniasByDepartment.some((d) => d.departmentId === selectedDeptTab);
    return exists ? selectedDeptTab : 'ALL';
  }, [
    hasMultipleDepartments,
    byDepartment,
    coloniasByDepartment,
    selectedDeptTab,
  ]);

  const activeDepartmentCard: DepartmentColoniasStats | null =
    !hasMultipleDepartments
      ? (coloniasByDepartment[0] ?? null)
      : effectiveSelectedDeptTab !== 'ALL'
        ? (coloniasByDepartment.find(
            (d) => d.departmentId === effectiveSelectedDeptTab,
          ) ?? null)
        : null;

  const maxOverallColoniaTotal = Math.max(
    1,
    ...topColonias.map((item) => item.total),
  );

  const departmentColorMap = React.useMemo(() => {
    const map = new Map<string, string>();
    byDepartment.forEach((d) => map.set(d.code, d.colorHex));
    return map;
  }, [byDepartment]);

  const activeDeptCode = React.useMemo(() => {
    if (!hasMultipleDepartments) {
      return (
        byDepartment[0]?.code ??
        coloniasByDepartment[0]?.departmentCode ??
        null
      );
    }
    if (effectiveSelectedDeptTab === 'ALL') return null;
    const foundCol = coloniasByDepartment.find(
      (d) => d.departmentId === effectiveSelectedDeptTab,
    );
    if (foundCol) return foundCol.departmentCode;
    const foundDept = byDepartment.find(
      (d) => d.id === effectiveSelectedDeptTab,
    );
    return foundDept ? foundDept.code : null;
  }, [
    hasMultipleDepartments,
    effectiveSelectedDeptTab,
    coloniasByDepartment,
    byDepartment,
  ]);

  const activeDeptName = React.useMemo(() => {
    if (!activeDeptCode) return 'Todas las dependencias';
    const found = byDepartment.find((d) => d.code === activeDeptCode);
    if (found) return found.name;
    const foundCol = coloniasByDepartment.find(
      (d) => d.departmentCode === activeDeptCode,
    );
    return foundCol ? foundCol.departmentName : activeDeptCode;
  }, [activeDeptCode, byDepartment, coloniasByDepartment]);

  const filteredHeatmapPoints = React.useMemo(() => {
    if (!activeDeptCode) return heatmapPoints;
    return heatmapPoints.filter((p) => p.departmentCode === activeDeptCode);
  }, [heatmapPoints, activeDeptCode]);

  const selectedPoint = React.useMemo(() => {
    if (!selectedPointId) return null;
    return heatmapPoints.find((p) => p.id === selectedPointId) ?? null;
  }, [heatmapPoints, selectedPointId]);

  const resolvePointColor = React.useCallback(
    (code: string, explicitColor?: string) =>
      explicitColor ||
      departmentColorMap.get(code) ||
      DEPARTMENT_ORIGINAL_COLORS[code] ||
      '#155ead',
    [departmentColorMap],
  );

  const mapMarkers = React.useMemo(() => {
    return filteredHeatmapPoints.map((p) => {
      const colorHex = resolvePointColor(p.departmentCode, p.departmentColor);
      return {
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        colorHex,
        title: `${p.folio} · ${p.departmentCode} · ${p.addressReference || 'Torreón'} (${p.status})`,
        selected: p.id === selectedPointId,
      };
    });
  }, [filteredHeatmapPoints, resolvePointColor, selectedPointId]);

  const mapCenter = React.useMemo(() => {
    if (selectedPoint) {
      return { lat: selectedPoint.lat, lng: selectedPoint.lng };
    }
    if (filteredHeatmapPoints.length > 0 && activeDeptCode) {
      const avgLat =
        filteredHeatmapPoints.reduce((acc, p) => acc + p.lat, 0) /
        filteredHeatmapPoints.length;
      const avgLng =
        filteredHeatmapPoints.reduce((acc, p) => acc + p.lng, 0) /
        filteredHeatmapPoints.length;
      return { lat: avgLat, lng: avgLng };
    }
    return { lat: 25.5428, lng: -103.4068 };
  }, [selectedPoint, filteredHeatmapPoints, activeDeptCode]);

  const mapZoom = selectedPoint ? 15 : activeDeptCode ? 13 : 12;

  if (loading && !analytics) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-[16px] bg-white border border-[#dce4ed] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="bg-white border border-[#dce4ed] rounded-[16px] p-8 text-center text-sm text-[#5e7085]">
        No hay datos analíticos disponibles aún.
      </div>
    );
  }

  const { kpis } = analytics;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-[22px] sm:text-[26px] font-bold text-[#0e315a]">
          Dashboard de Inteligencia Urbana (BI)
        </h2>
        <p className="text-[13px] text-[#5e7085]">
          Indicadores consolidados de cumplimiento SLA, colonias críticas por
          dependencia y mapa de incidencias geoespacial.
        </p>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#dce4ed] rounded-[16px] p-5 shadow-2xs flex flex-col gap-2">
          <div className="flex items-center justify-between text-[#5e7085] text-xs font-semibold">
            <span>Total Incidencias</span>
            <Layers className="size-4 text-[#155ead]" />
          </div>
          <p className="text-3xl font-extrabold text-[#0e315a]">
            {kpis.totalReports}
          </p>
          <p className="text-[11px] text-[#5e7085]">
            {kpis.pendingReports} activas · {kpis.resolvedReports} resueltas
          </p>
        </div>

        <div className="bg-white border border-[#dce4ed] rounded-[16px] p-5 shadow-2xs flex flex-col gap-2">
          <div className="flex items-center justify-between text-[#5e7085] text-xs font-semibold">
            <span>Cumplimiento SLA</span>
            <CheckCircle2 className="size-4 text-[#18734a]" />
          </div>
          <p className="text-3xl font-extrabold text-[#18734a]">
            {kpis.slaCompliancePct}%
          </p>
          <p className="text-[11px] text-[#5e7085]">
            Cierres dentro de ventana normativa
          </p>
        </div>

        <div className="bg-white border border-[#dce4ed] rounded-[16px] p-5 shadow-2xs flex flex-col gap-2">
          <div className="flex items-center justify-between text-[#5e7085] text-xs font-semibold">
            <span>Tiempo Medio de Solución</span>
            <Clock className="size-4 text-[#d97706]" />
          </div>
          <p className="text-3xl font-extrabold text-[#0e315a]">
            {kpis.avgResolutionHours} hrs
          </p>
          <p className="text-[11px] text-[#5e7085]">
            {kpis.activeCrewsCount} cuadrillas activas en turno
          </p>
        </div>

        <div className="bg-white border border-[#dce4ed] rounded-[16px] p-5 shadow-2xs flex flex-col gap-2">
          <div className="flex items-center justify-between text-[#5e7085] text-xs font-semibold">
            <span>Confirmaciones Agrupadas</span>
            <Users className="size-4 text-[#0284c7]" />
          </div>
          <p className="text-3xl font-extrabold text-[#155ead]">
            {kpis.groupedConfirmations}
          </p>
          <p className="text-[11px] text-[#5e7085]">
            Folios duplicados evitados por geo-desduplicación
          </p>
        </div>
      </div>

      {/* Colonias con Más Reportes por Dependencia */}
      <section className="bg-white border border-[#dce4ed] rounded-[18px] p-5 flex flex-col gap-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#edf2f7] pb-3.5">
          <div className="space-y-0.5">
            <h3 className="font-bold text-[16px] text-[#0e315a] flex items-center gap-2">
              <MapPin className="size-4 text-[#155ead] shrink-0" />
              <span>Colonias con Más Reportes por Dependencia</span>
            </h3>
            <p className="text-[12px] text-[#5e7085]">
              Concentración territorial de incidencias para priorizar operativos
              preventivos por sector urbano.
            </p>
          </div>

          {hasMultipleDepartments && (
            <div className="flex flex-wrap items-center gap-1.5 bg-[#f3f6fa] p-1 rounded-xl border border-[#dce4ed]">
              <button
                type="button"
                onClick={() => setSelectedDeptTab('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  effectiveSelectedDeptTab === 'ALL'
                    ? 'bg-[#0e315a] text-white shadow-2xs'
                    : 'text-[#5e7085] hover:text-[#0e315a]'
                }`}
              >
                Comparativa General
              </button>
              {coloniasByDepartment.map((dept) => {
                const isSelected =
                  effectiveSelectedDeptTab === dept.departmentId;
                return (
                  <button
                    key={dept.departmentId}
                    type="button"
                    onClick={() => setSelectedDeptTab(dept.departmentId)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#0e315a] shadow-2xs border border-[#dce4ed]'
                        : 'text-[#5e7085] hover:text-[#0e315a]'
                    }`}
                  >
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: dept.colorHex }}
                    />
                    <span>{dept.departmentCode}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Vista enfocada en una sola dependencia (Supervisor o pestaña seleccionada) */}
        {activeDepartmentCard ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 flex flex-col gap-3">
              <div className="flex items-center justify-between bg-[#f8fafd] border border-[#dce4ed] rounded-[14px] p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <DepartmentLogo
                    code={activeDepartmentCard.departmentCode}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0e315a] truncate">
                      {activeDepartmentCard.departmentName}
                    </p>
                    <p className="text-[11px] text-[#5e7085]">
                      {activeDepartmentCard.totalDepartmentReports} reportes en{' '}
                      {activeDepartmentCard.distinctColoniasCount}{' '}
                      {activeDepartmentCard.distinctColoniasCount === 1
                        ? 'colonia'
                        : 'colonias'}
                    </p>
                  </div>
                </div>
                {activeDepartmentCard.topColonia && (
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]">
                      <Award className="size-3.5" />
                      Top #1: {activeDepartmentCard.topColonia}
                    </span>
                  </div>
                )}
              </div>

              {activeDepartmentCard.colonias.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#5e7085] bg-[#f8fafd] rounded-[14px] border border-dashed border-[#dce4ed]">
                  No hay reportes registrados para esta dependencia aún.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {activeDepartmentCard.colonias.map((col, idx) => {
                    const maxInDept = Math.max(
                      1,
                      activeDepartmentCard.colonias[0]?.total ?? 1,
                    );
                    const barPct = Math.max(
                      8,
                      Math.round((col.total / maxInDept) * 100),
                    );
                    return (
                      <div
                        key={col.colonia}
                        className="p-3 rounded-[12px] border border-[#e6edf5] bg-white hover:border-[#c6d6e8] transition-colors space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`size-5 rounded-md flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                                idx === 0
                                  ? 'bg-[#0e315a] text-white'
                                  : 'bg-[#edf2f7] text-[#172b43]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="font-bold text-[#172b43] truncate">
                              {col.colonia}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-semibold text-[#5e7085]">
                              {col.sharePct}%
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#f3f6fa] text-[#0e315a]">
                              {col.total}
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-2 bg-[#f3f6fa] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${barPct}%`,
                              backgroundColor: activeDepartmentCard.colorHex,
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-[#5e7085]">
                          <span>
                            {col.pending} pendientes · {col.resolved} resueltos
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#155ead]">
                            <ThumbsUp className="size-3" />
                            {col.upvotes} confirmaciones
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 overflow-x-auto border border-[#e6edf5] rounded-[14px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafd] border-b border-[#e6edf5] text-[#5e7085] uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3.5 font-bold">#</th>
                    <th className="py-2.5 px-3.5 font-bold">Colonia / Sector</th>
                    <th className="py-2.5 px-3 text-right font-bold">Total</th>
                    <th className="py-2.5 px-3 text-right font-bold">% Depto.</th>
                    <th className="py-2.5 px-3 text-right font-bold">Activos</th>
                    <th className="py-2.5 px-3.5 text-right font-bold">
                      Resueltos
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2f7]">
                  {activeDepartmentCard.colonias.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 text-center text-[#5e7085]"
                      >
                        Sin datos de colonias para mostrar.
                      </td>
                    </tr>
                  ) : (
                    activeDepartmentCard.colonias.map((col, idx) => (
                      <tr
                        key={col.colonia}
                        className="hover:bg-[#f8fafd] transition-colors"
                      >
                        <td className="py-2.5 px-3.5 font-bold text-[#5e7085]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3.5 font-semibold text-[#172b43]">
                          {col.colonia}
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-[#0e315a]">
                          {col.total}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#5e7085]">
                          {col.sharePct}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#d97706]">
                          {col.pending}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-semibold text-[#18734a]">
                          {col.resolved}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Vista Comparativa Multi-Dependencia (Admin General) */
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {coloniasByDepartment.map((dept) => {
                const maxInDept = Math.max(
                  1,
                  dept.colonias[0]?.total ?? 1,
                );
                return (
                  <div
                    key={dept.departmentId}
                    className="rounded-[16px] border border-[#dce4ed] bg-[#fbfcfe] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#edf2f7]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DepartmentLogo code={dept.departmentCode} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#0e315a] truncate">
                            {dept.departmentCode} · {dept.departmentName}
                          </p>
                          <p className="text-[11px] text-[#5e7085]">
                            {dept.totalDepartmentReports}{' '}
                            {dept.totalDepartmentReports === 1
                              ? 'reporte'
                              : 'reportes'}{' '}
                            · {dept.distinctColoniasCount}{' '}
                            {dept.distinctColoniasCount === 1
                              ? 'colonia'
                              : 'colonias'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {dept.topColonia && (
                      <div
                        className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs border"
                        style={{
                          backgroundColor: `${dept.colorHex}12`,
                          borderColor: `${dept.colorHex}35`,
                        }}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Award
                            className="size-3.5 shrink-0"
                            style={{ color: dept.colorHex }}
                          />
                          <span className="font-bold text-[#0e315a] truncate">
                            {dept.topColonia}
                          </span>
                        </div>
                        <span
                          className="font-extrabold shrink-0"
                          style={{ color: dept.colorHex }}
                        >
                          {dept.topColoniaCount}{' '}
                          {dept.topColoniaCount === 1 ? 'rep.' : 'reps.'}
                        </span>
                      </div>
                    )}

                    {dept.colonias.length === 0 ? (
                      <p className="text-xs text-[#5e7085] py-4 text-center">
                        Sin reportes registrados aún.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        {dept.colonias.slice(0, 5).map((col, index) => {
                          const barPct = Math.max(
                            8,
                            Math.round((col.total / maxInDept) * 100),
                          );
                          return (
                            <div key={col.colonia} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#172b43] truncate">
                                  {index + 1}. {col.colonia}
                                </span>
                                <span className="font-bold text-[#0e315a] shrink-0">
                                  {col.total}{' '}
                                  <span className="text-[10px] font-normal text-[#5e7085]">
                                    ({col.sharePct}%)
                                  </span>
                                </span>
                              </div>
                              <div className="w-full h-2 bg-[#edf2f7] rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${barPct}%`,
                                    backgroundColor: dept.colorHex,
                                  }}
                                />
                              </div>
                              <div className="flex justify-between text-[10px] text-[#5e7085]">
                                <span>
                                  {col.pending} pend. · {col.resolved} res.
                                </span>
                                <span>{col.upvotes} votos</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Ranking Consolidado Multi-Dependencia */}
            {topColonias.length > 0 && (
              <div className="rounded-[15px] border border-[#e6edf5] bg-[#f8fafd] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0e315a] flex items-center gap-1.5">
                    <Building2 className="size-3.5 text-[#155ead]" />
                    <span>
                      Top Colonias con Mayor Incidencia Acumulada (Cruce por
                      Dependencia)
                    </span>
                  </h4>
                  <span className="text-[11px] text-[#5e7085]">
                    Top {Math.min(6, topColonias.length)} sectores
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {topColonias.slice(0, 6).map((item, idx) => {
                    const totalBarPct = Math.max(
                      12,
                      Math.round((item.total / maxOverallColoniaTotal) * 100),
                    );
                    return (
                      <div
                        key={item.colonia}
                        className="bg-white border border-[#dce4ed] rounded-xl p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="size-5 rounded-md bg-[#0e315a] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-[#172b43] truncate">
                              {item.colonia}
                            </span>
                          </div>
                          <span className="font-extrabold text-[#0e315a] shrink-0">
                            {item.total}{' '}
                            {item.total === 1 ? 'reporte' : 'reportes'}
                          </span>
                        </div>

                        <div className="w-full h-2.5 bg-[#f3f6fa] rounded-full overflow-hidden">
                          <div
                            className="h-full flex rounded-full overflow-hidden"
                            style={{ width: `${totalBarPct}%` }}
                          >
                            {item.byDepartment.map((d) => (
                              <div
                                key={d.departmentCode}
                                title={`${d.departmentCode}: ${d.count}`}
                                style={{
                                  width: `${(d.count / item.total) * 100}%`,
                                  backgroundColor: d.colorHex,
                                }}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.byDepartment.map((d) => (
                              <span
                                key={d.departmentCode}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-[#f3f6fa] text-[#172b43]"
                              >
                                <span
                                  className="size-2 rounded-full"
                                  style={{ backgroundColor: d.colorHex }}
                                />
                                {d.departmentCode}: {d.count}
                              </span>
                            ))}
                          </div>
                          <span className="text-[#5e7085]">
                            {item.pending} activos · {item.resolved} resueltos
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Heatmap + Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white border border-[#dce4ed] rounded-[18px] p-5 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="font-bold text-[15px] text-[#0e315a] flex items-center gap-2">
                <MapPin
                  className="size-4 shrink-0"
                  style={{
                    color: activeDeptCode
                      ? resolvePointColor(activeDeptCode)
                      : '#155ead',
                  }}
                />
                <span>Mapa de Incidencias en Torreón</span>
              </h3>
              <p className="text-[11px] text-[#5e7085] flex items-center gap-1.5">
                {activeDeptCode && (
                  <span
                    className="size-2 rounded-full inline-block shrink-0"
                    style={{
                      backgroundColor: resolvePointColor(activeDeptCode),
                    }}
                  />
                )}
                <span>
                  {filteredHeatmapPoints.length}{' '}
                  {filteredHeatmapPoints.length === 1
                    ? 'reporte visible'
                    : 'reportes visibles'}{' '}
                  · {activeDeptName}
                </span>
              </p>
            </div>

            {hasMultipleDepartments && (
              <div className="flex flex-wrap items-center gap-1 bg-[#f3f6fa] p-1 rounded-xl border border-[#dce4ed]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeptTab('ALL');
                    setSelectedPointId(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    effectiveSelectedDeptTab === 'ALL'
                      ? 'bg-[#0e315a] text-white shadow-2xs'
                      : 'text-[#5e7085] hover:text-[#0e315a]'
                  }`}
                >
                  Todas
                </button>
                {coloniasByDepartment.map((dept) => {
                  const isSelected =
                    effectiveSelectedDeptTab === dept.departmentId ||
                    activeDeptCode === dept.departmentCode;
                  return (
                    <button
                      key={dept.departmentId}
                      type="button"
                      onClick={() => {
                        setSelectedDeptTab(dept.departmentId);
                        setSelectedPointId(null);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-white text-[#0e315a] shadow-2xs border border-[#dce4ed]'
                          : 'text-[#5e7085] hover:text-[#0e315a]'
                      }`}
                    >
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: dept.colorHex }}
                      />
                      <span>{dept.departmentCode}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <InteractiveMap
            center={mapCenter}
            zoom={mapZoom}
            heightClass="h-[340px]"
            markers={mapMarkers}
            onMarkerClick={(id) =>
              setSelectedPointId((prev) => (prev === id ? null : id))
            }
          />

          {selectedPoint && (
            <div className="p-3 bg-[#f8fafd] border border-[#dce4ed] rounded-[14px] flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: resolvePointColor(
                      selectedPoint.departmentCode,
                      selectedPoint.departmentColor,
                    ),
                  }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#0e315a]">
                      {selectedPoint.folio}
                    </span>
                    <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-white border border-[#dce4ed] text-[#172b43]">
                      {selectedPoint.departmentCode}
                    </span>
                    <span className="text-[11px] font-semibold text-[#5e7085]">
                      {selectedPoint.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5e7085] truncate">
                    {selectedPoint.addressReference || 'Sin referencia'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPointId(null)}
                className="p-1 rounded-lg hover:bg-[#edf2f7] text-[#5e7085] cursor-pointer"
                title="Cerrar detalle"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-white border border-[#dce4ed] rounded-[18px] p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[15px] text-[#0e315a] flex items-center gap-2">
                <Activity className="size-4 text-[#155ead]" />
                <span>
                  {hasMultipleDepartments
                    ? 'Distribución por Dependencia'
                    : 'Resumen de Dependencia'}
                </span>
              </h3>
              <span className="text-[10px] text-[#5e7085]">
                {hasMultipleDepartments
                  ? 'Haz clic para filtrar el mapa'
                  : 'Dependencia asignada'}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {byDepartment.map((dept) => {
                const pct = Math.round((dept.total / maxDeptTotal) * 100);
                const isSelected =
                  effectiveSelectedDeptTab === dept.id ||
                  activeDeptCode === dept.code;

                if (!hasMultipleDepartments) {
                  return (
                    <div
                      key={dept.id}
                      className="w-full text-left p-3 rounded-[12px] border border-[#0e315a] bg-[#f8fafd] shadow-2xs"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dept.colorHex }}
                          />
                          <span className="font-semibold text-[#172b43] truncate">
                            {dept.code} · {dept.name}
                          </span>
                        </div>
                        <span className="font-bold text-[#0e315a] shrink-0">
                          {dept.total}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#edf2f7] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${dept.total > 0 ? pct : 0}%`,
                            backgroundColor: dept.colorHex,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-[#5e7085] mt-1.5">
                        <span>{dept.resolved} resueltos</span>
                        <span>{dept.pending} pendientes</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => {
                      if (isSelected && effectiveSelectedDeptTab !== 'ALL') {
                        setSelectedDeptTab('ALL');
                      } else {
                        setSelectedDeptTab(dept.id);
                      }
                      setSelectedPointId(null);
                    }}
                    className={`w-full text-left p-2.5 rounded-[12px] border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0e315a] bg-[#f8fafd] shadow-2xs ring-1 ring-[#0e315a]'
                        : 'border-transparent hover:border-[#dce4ed] hover:bg-[#f8fafd]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dept.colorHex }}
                        />
                        <span className="font-semibold text-[#172b43] truncate">
                          {dept.code} · {dept.name}
                        </span>
                      </div>
                      <span className="font-bold text-[#0e315a] shrink-0">
                        {dept.total}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#f3f6fa] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: dept.colorHex,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-[#5e7085] mt-1">
                      <span>{dept.resolved} resueltos</span>
                      <span>{dept.pending} pendientes</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#dce4ed] rounded-[18px] p-5 grid grid-cols-2 gap-4">
            <div>
              <h4 className="text-xs font-bold uppercase text-[#5e7085] mb-2">
                Por Estatus
              </h4>
              <ul className="space-y-1.5 text-xs">
                {byStatus.map((s) => (
                  <li key={s.status} className="flex justify-between">
                    <span className="text-[#172b43]">
                      {s.status.replace('_', ' ')}
                    </span>
                    <span className="font-bold text-[#0e315a]">{s.count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase text-[#5e7085] mb-2">
                Por Riesgo
              </h4>
              <ul className="space-y-1.5 text-xs">
                {byRiskLevel.map((r) => (
                  <li key={r.riskLevel} className="flex justify-between">
                    <span className="text-[#172b43]">{r.riskLevel}</span>
                    <span className="font-bold text-[#0e315a]">{r.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
