'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import {
  Activity,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Users,
} from 'lucide-react';
import { AnalyticsDashboard, DepartmentItem } from '../lib/api';
import { DepartmentLogo } from './DepartmentLogo';

const InteractiveMap = dynamic(
  () => import('./InteractiveMap').then((m) => m.InteractiveMap),
  { ssr: false },
);

export type AnalyticsDatePreset = 'all' | 'today' | 'week' | 'month';

interface AnalyticsBiViewProps {
  analytics: AnalyticsDashboard | null;
  loading: boolean;
  departments?: DepartmentItem[];
  selectedDepartmentId?: string;
  onSelectDepartment?: (departmentId: string) => void;
  canSelectDepartment?: boolean;
  datePreset?: AnalyticsDatePreset;
  onDatePresetChange?: (preset: AnalyticsDatePreset) => void;
}

export const AnalyticsBiView: React.FC<AnalyticsBiViewProps> = ({
  analytics,
  loading,
  departments = [],
  selectedDepartmentId = 'ALL',
  onSelectDepartment,
  canSelectDepartment = false,
  datePreset = 'all',
  onDatePresetChange,
}) => {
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

  const { kpis, byDepartment, byStatus, byRiskLevel, heatmapPoints } = analytics;
  const maxDeptTotal = Math.max(1, ...byDepartment.map((d) => d.total));
  const activeDept = departments.find((d) => d.id === selectedDepartmentId);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] sm:text-[26px] font-bold text-[#0e315a]">
            Dashboard de Inteligencia Urbana (BI)
          </h2>
          <p className="text-[13px] text-[#5e7085]">
            {activeDept
              ? `Métricas exclusivas de ${activeDept.name}`
              : 'Indicadores consolidados por dependencia, cumplimiento SLA y mapa de calor geoespacial.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSelectDepartment && onSelectDepartment && departments.length > 0 && (
            <div className="flex items-center gap-1.5 bg-white border border-[#dce4ed] rounded-xl px-2.5 py-1.5 shadow-2xs">
              <Building2 className="size-3.5 text-[#155ead] shrink-0" />
              <select
                aria-label="Filtrar analítica por dependencia"
                value={selectedDepartmentId}
                onChange={(e) => onSelectDepartment(e.target.value)}
                className="text-xs font-semibold text-[#0e315a] bg-transparent outline-none cursor-pointer pr-1"
              >
                <option value="ALL">Todas las dependencias</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.name.split('(')[0].trim()}
                  </option>
                ))}
              </select>
            </div>
          )}

          {onDatePresetChange && (
            <div className="flex items-center gap-1.5 bg-white border border-[#dce4ed] rounded-xl px-2.5 py-1.5 shadow-2xs">
              <Calendar className="size-3.5 text-[#155ead] shrink-0" />
              <select
                aria-label="Filtrar analítica por periodo"
                value={datePreset}
                onChange={(e) =>
                  onDatePresetChange(e.target.value as AnalyticsDatePreset)
                }
                className="text-xs font-semibold text-[#0e315a] bg-transparent outline-none cursor-pointer pr-1"
              >
                <option value="all">Todo el historial</option>
                <option value="today">Hoy</option>
                <option value="week">Últimos 7 días</option>
                <option value="month">Últimos 30 días</option>
              </select>
            </div>
          )}
        </div>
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

      {/* Per-Department Breakdown Cards */}
      {byDepartment.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {byDepartment.map((dept) => {
            const slaPct = dept.slaCompliancePct ?? 100;
            const resolutionPct =
              dept.total > 0 ? Math.round((dept.resolved / dept.total) * 100) : 0;
            const isSelected = selectedDepartmentId === dept.id;
            return (
              <div
                key={dept.id}
                onClick={() => {
                  if (canSelectDepartment && onSelectDepartment) {
                    onSelectDepartment(isSelected ? 'ALL' : dept.id);
                  }
                }}
                className={`bg-white border rounded-[16px] p-4 shadow-2xs flex flex-col gap-3 transition-all ${
                  canSelectDepartment ? 'cursor-pointer hover:border-[#155ead]' : ''
                } ${
                  isSelected
                    ? 'border-[#155ead] ring-2 ring-[#155ead]/15'
                    : 'border-[#dce4ed]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <DepartmentLogo code={dept.code} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0e315a] truncate">
                        {dept.code} · {dept.name.split('(')[0].trim()}
                      </p>
                      <p className="text-[11px] text-[#5e7085]">
                        {dept.activeCrewsCount ?? 0} cuadrillas activas
                      </p>
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white shrink-0"
                    style={{ backgroundColor: dept.colorHex }}
                  >
                    {dept.total}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-[#f8fafd] border border-[#eef2f6] rounded-xl p-2.5">
                  <div>
                    <p className="text-[10px] font-semibold text-[#5e7085]">
                      Resueltos
                    </p>
                    <p className="text-sm font-extrabold text-[#18734a]">
                      {dept.resolved}
                      <span className="text-[10px] font-semibold text-[#5e7085] ml-0.5">
                        ({resolutionPct}%)
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[#5e7085]">
                      Pendientes
                    </p>
                    <p className="text-sm font-extrabold text-[#d97706]">
                      {dept.pending}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[#5e7085]">
                      SLA
                    </p>
                    <p className="text-sm font-extrabold text-[#155ead]">
                      {slaPct}%
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#5e7085]">
                  <span>Prom. solución: {dept.avgResolutionHours ?? 0} hrs</span>
                  <span>{dept.groupedConfirmations ?? 0} respaldos</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Heatmap + Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white border border-[#dce4ed] rounded-[18px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[15px] text-[#0e315a] flex items-center gap-2">
              <Flame className="size-4 text-[#ea580c]" />
              <span>Mapa de Calor de Incidencias (Hotspots Torreón)</span>
            </h3>
            <span className="text-[11px] text-[#5e7085]">
              {heatmapPoints.length} puntos analizados
            </span>
          </div>
          <InteractiveMap
            zoom={12}
            heightClass="h-[340px]"
            heatmapPoints={heatmapPoints.map((p) => ({
              lat: p.lat,
              lng: p.lng,
              weight: p.weight,
            }))}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-white border border-[#dce4ed] rounded-[18px] p-5 flex flex-col gap-3.5">
            <h3 className="font-bold text-[15px] text-[#0e315a] flex items-center gap-2">
              <Activity className="size-4 text-[#155ead]" />
              <span>Distribución por Dependencia</span>
            </h3>
            <div className="flex flex-col gap-3">
              {byDepartment.map((dept) => {
                const pct = Math.round((dept.total / maxDeptTotal) * 100);
                return (
                  <div key={dept.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#172b43]">
                        {dept.code} · {dept.name}
                      </span>
                      <span className="font-bold text-[#0e315a]">
                        {dept.total}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#f3f6fa] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: dept.colorHex,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-[#5e7085]">
                      <span>{dept.resolved} resueltos</span>
                      <span>{dept.pending} pendientes</span>
                    </div>
                  </div>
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
