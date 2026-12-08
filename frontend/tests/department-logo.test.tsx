import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  DepartmentLogo,
  getDepartmentLogoMeta,
  inferDepartmentCodeFromEmail,
} from '../app/components/DepartmentLogo';

vi.mock('next/image', () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => {
    const rest = { ...props };
    delete rest.priority;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...rest} alt={rest.alt ?? ''} />;
  },
}));

describe('DepartmentLogo y detección de dominio institucional', () => {
  it('detecta correctamente los 6 dominios institucionales (admin y flotilla)', () => {
    expect(inferDepartmentCodeFromEmail('admin@simas.com.mx')).toBe('SIM');
    expect(inferDepartmentCodeFromEmail('cuadrilla1@flotilla.simas.com.mx')).toBe('SIM');
    expect(inferDepartmentCodeFromEmail('admin@laola.com.mx')).toBe('OLA');
    expect(inferDepartmentCodeFromEmail('cuadrilla2@flotilla.laola.com.mx')).toBe('OLA');
    expect(inferDepartmentCodeFromEmail('admin@obraspublicas.com.mx')).toBe('OBP');
    expect(inferDepartmentCodeFromEmail('cuadrilla3@flotilla.obraspublicas.com.mx')).toBe('OBP');
    expect(inferDepartmentCodeFromEmail('ciudadano@gmail.com')).toBeNull();
    expect(inferDepartmentCodeFromEmail(null)).toBeNull();
  });

  it('resuelve metadatos y renderiza logos para SIM, OLA y OBP', () => {
    expect(getDepartmentLogoMeta('sim')?.shortName).toBe('SIMAS');
    expect(getDepartmentLogoMeta('desconocido')).toBeNull();

    const { rerender } = render(<DepartmentLogo code="SIM" size="sm" />);
    expect(screen.getByAltText('Logo SIMAS Torreón')).toBeInTheDocument();

    rerender(<DepartmentLogo code="OLA" size="md" />);
    expect(screen.getByAltText('Logo La OLA')).toBeInTheDocument();

    rerender(<DepartmentLogo code="OBP" size="lg" />);
    expect(screen.getByAltText('Logo Dirección de Obras Públicas')).toBeInTheDocument();

    const { container } = render(<DepartmentLogo code="UNKNOWN" />);
    expect(container.firstChild).toBeNull();
  });
});
