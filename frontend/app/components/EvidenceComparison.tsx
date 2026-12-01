'use client';

import React from 'react';
import { Camera, Clock, ShieldCheck } from 'lucide-react';

interface EvidenceComparisonProps {
  beforeImageUrl?: string | null;
  afterImageUrl?: string | null;
  folio?: string;
  compact?: boolean;
  showPendingAfter?: boolean;
  beforeLabel?: string;
  afterLabel?: string;
}

/**
 * Muestra de manera uniforme la comparativa fotográfica cronológica
 * (1. Antes a la izquierda -> 2. Después a la derecha).
 */
export const EvidenceComparison: React.FC<EvidenceComparisonProps> = ({
  beforeImageUrl,
  afterImageUrl,
  folio,
  compact = false,
  showPendingAfter = false,
  beforeLabel = '1 · Antes (Reporte inicial)',
  afterLabel = '2 · Después (Cierre en sitio)',
}) => {
  if (!beforeImageUrl && !afterImageUrl && !showPendingAfter) {
    return null;
  }

  const showTwoColumns = Boolean(afterImageUrl) || showPendingAfter;
  const heightClass = compact ? 'h-40' : 'h-44 sm:h-48';

  return (
    <div
      className={`grid gap-3 ${
        showTwoColumns ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
      }`}
    >
      {/* 1. Foto ANTES */}
      <div className="rounded-xl overflow-hidden border border-[#dce4ed] bg-slate-100 flex flex-col">
        <div className="px-3 py-1.5 bg-[#f8fafd] border-b border-[#dce4ed] flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#0e315a] truncate">
            {beforeLabel}
          </span>
        </div>
        {beforeImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={beforeImageUrl}
            alt={folio ? `Evidencia antes - ${folio}` : 'Evidencia antes'}
            className={`w-full ${heightClass} object-cover`}
          />
        ) : (
          <div
            className={`${heightClass} flex flex-col items-center justify-center text-[#5e7085] gap-1.5 px-3 text-center`}
          >
            <Camera className="size-5 opacity-50" />
            <span className="text-xs">Sin fotografía inicial</span>
          </div>
        )}
      </div>

      {/* 2. Foto DESPUÉS */}
      {showTwoColumns && (
        <div
          className={`rounded-xl overflow-hidden border flex flex-col ${
            afterImageUrl
              ? 'border-[#c1e5cf] bg-slate-100'
              : 'border-dashed border-[#dce4ed] bg-[#f8fafd]'
          }`}
        >
          <div
            className={`px-3 py-1.5 border-b flex items-center gap-1.5 ${
              afterImageUrl
                ? 'bg-[#eaf6ef] border-[#c1e5cf] text-[#18734a]'
                : 'bg-[#f8fafd] border-[#dce4ed] text-[#5e7085]'
            }`}
          >
            {afterImageUrl ? (
              <ShieldCheck className="size-3.5 shrink-0" />
            ) : (
              <Clock className="size-3.5 shrink-0" />
            )}
            <span className="text-[11px] font-bold truncate">{afterLabel}</span>
          </div>
          {afterImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={afterImageUrl}
              alt={folio ? `Evidencia después - ${folio}` : 'Evidencia después'}
              className={`w-full ${heightClass} object-cover`}
            />
          ) : (
            <div
              className={`${heightClass} flex flex-col items-center justify-center text-[#5e7085] gap-1.5 px-4 text-center`}
            >
              <Clock className="size-5 opacity-50" />
              <span className="text-xs font-medium">
                Pendiente de cierre técnico en campo
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

